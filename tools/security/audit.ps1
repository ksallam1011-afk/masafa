<#
.SYNOPSIS
  Security audit for the current repository. Works in any project.

.DESCRIPTION
  Installed globally by tools/security/install_global.py.
  Finds scanners on PATH (or in %LOCALAPPDATA%\sec-tools\bin) and skips the
  checks that make no sense for this project (no package.json -> no npm audit).

.EXAMPLE
  sec-audit
  sec-audit -Fast
#>
[CmdletBinding()]
param([switch]$Fast, [switch]$Staged)

$ErrorActionPreference = "Continue"
try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch { }

$root = (Get-Location).Path
$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$report = Join-Path $root ".sec-reports\$stamp"
New-Item -ItemType Directory -Force -Path $report | Out-Null

$toolBin = Join-Path $env:LOCALAPPDATA "sec-tools\bin"
$issues = 0
$warnings = 0

function Find-Tool($name) {
  $cmd = Get-Command $name -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  $fallback = Join-Path $toolBin "$name.exe"
  if (Test-Path $fallback) { return $fallback }
  return $null
}

function Step($name) { Write-Host "`n=== $name ===" -ForegroundColor Cyan }
function Ok($msg)     { Write-Host "  [ok] $msg" -ForegroundColor Green }
function Bad($msg)    { Write-Host "  [!] $msg" -ForegroundColor Red; $script:issues++ }
function Warn($msg)   { Write-Host "  [~] $msg" -ForegroundColor Yellow; $script:warnings++ }
function Skip($msg)   { Write-Host "  [--] $msg" -ForegroundColor DarkGray }

Write-Host "Scanning $root" -ForegroundColor DarkGray

# --------------------------------------------------------------- dependencies
$pkg = Join-Path $root "package.json"
if (Test-Path $pkg) {
  Step "npm audit"
  if (Test-Path (Join-Path $root "package-lock.json")) {
    $all = & npm.cmd audit --json 2>$null
    $all | Out-File (Join-Path $report "npm-audit.json") -Encoding utf8
    $prod = & npm.cmd audit --omit=dev --json 2>$null
    $prod | Out-File (Join-Path $report "npm-audit-prod.json") -Encoding utf8
    try {
      $c = ($all | ConvertFrom-Json).metadata.vulnerabilities
      Write-Host "  info: $($c.critical) critical / $($c.high) high (incl. dev)" -ForegroundColor DarkGray
      $p = ($prod | ConvertFrom-Json).metadata.vulnerabilities
      if (([int]$p.critical + [int]$p.high) -gt 0) {
        Bad "npm (production): $($p.critical) critical / $($p.high) high"
      } else { Ok "npm (production): clean" }
    } catch { Skip "could not parse npm audit" }
  } else { Skip "no package-lock.json" }

  $osv = Find-Tool "osv-scanner"
  if ($osv) {
    Step "osv-scanner"
    $out = (& $osv scan --lockfile package-lock.json 2>&1 | Out-String)
    $out | Out-File (Join-Path $report "osv.txt") -Encoding utf8
    $rows = @($out -split "`n" | Where-Object { $_ -match "osv\.dev/" })
    $devRows = @($rows | Where-Object { $_ -match "\(dev\)" })
    if ($rows.Count -eq 0) { Ok "osv-scanner: no known CVEs" }
    elseif ($devRows.Count -eq $rows.Count) { Warn "osv-scanner: $($rows.Count) CVE(s), dev-only" }
    else {
      $rows | Select-Object -First 6 | ForEach-Object { Write-Host "  $_" }
      Bad "osv-scanner: $($rows.Count - $devRows.Count) CVE(s) in shipped packages"
    }
  } else { Skip "osv-scanner not installed (sec-fetch)" }
} else {
  Skip "not a Node project - npm audit / osv skipped"
}

# -------------------------------------------------------------------- secrets
Step "gitleaks (secrets)"
$gitleaks = Find-Tool "gitleaks"
if ($gitleaks) {
  $gl = Join-Path $report "gitleaks.json"
  if ($Staged) {
    & $gitleaks protect --staged --redact --no-banner --log-level error `
      --report-format json --report-path $gl 2>$null
  } elseif (Test-Path (Join-Path $root ".git")) {
    & $gitleaks git . --redact --no-banner --log-level error `
      --report-format json --report-path $gl 2>$null
  } else {
    & $gitleaks dir . --redact --no-banner --log-level error `
      --report-format json --report-path $gl 2>$null
  }
  $found = 0
  if (Test-Path $gl) {
    try { $found = @((Get-Content $gl -Raw | ConvertFrom-Json)).Count } catch { $found = 0 }
  }
  if ($found -eq 0) { Ok "gitleaks: no secrets" }
  else { Bad "gitleaks: $found secret(s) - rotate them, git history keeps them" }
} else { Skip "gitleaks not installed (sec-fetch)" }

# ----------------------------------------------------------------------- SAST
if (-not $Fast) {
  Step "semgrep (multi-language)"
  $semgrep = Find-Tool "semgrep"
  if ($semgrep) {
    $cfg = "p/default,p/javascript,p/typescript,p/python,p/owasp-top-ten,p/secrets"
    & $semgrep scan --config $cfg --json --metrics off `
      --exclude node_modules --exclude dist --exclude .git --exclude .sec-reports 2>$null |
      Out-File (Join-Path $report "semgrep.json") -Encoding utf8
    try {
      $sg = Get-Content (Join-Path $report "semgrep.json") -Raw | ConvertFrom-Json
      $n = @($sg.results).Count
      if ($n -eq 0) { Ok "semgrep: clean" } else { Bad "semgrep: $n finding(s)" }
    } catch { Skip "semgrep produced no report" }
  } else { Skip "semgrep not installed" }
} else { Skip "semgrep skipped (-Fast)" }

$py = Get-ChildItem -Path $root -Recurse -Filter *.py -File -ErrorAction SilentlyContinue |
  Where-Object { $_.FullName -notmatch "node_modules|\.git|\.sec-reports|venv|__pycache__" } |
  Select-Object -First 1
if ($py) {
  Step "bandit (Python)"
  $bandit = Find-Tool "bandit"
  if (-not $bandit) { $bandit = Find-Tool "bandit.exe" }
  if ($bandit) {
    & $bandit -r . -x .\node_modules,.\.git,.\dist,.\venv,.\.sec-reports -ll -q `
      -f txt -o (Join-Path $report "bandit.txt") 2>&1 | Out-Null
    if ($LASTEXITCODE -eq 0) { Ok "bandit: clean" }
    else { Bad "bandit: issues found (see report)" }
  } else { Skip "bandit not installed" }
} else { Skip "no Python files - bandit skipped" }

# ------------------------------------------------------------------ filesystem
$trivy = Find-Tool "trivy"
if ($trivy) {
  Step "trivy (deps + misconfig)"
  & $trivy fs . --severity HIGH,CRITICAL --ignore-unfixed --quiet --no-progress `
    --skip-dirs node_modules --skip-dirs .git --skip-dirs dist --skip-dirs .sec-reports `
    --format json --output (Join-Path $report "trivy.json") 2>$null | Out-Null
  try {
    $tj = Get-Content (Join-Path $report "trivy.json") -Raw | ConvertFrom-Json
    $v = @($tj.Results | ForEach-Object { $_.Vulnerabilities } | Where-Object { $_ })
    if ($v.Count -eq 0) { Ok "trivy: no HIGH/CRITICAL" }
    else {
      $v | ForEach-Object { "  - $($_.PkgName) $($_.InstalledVersion) -> $($_.FixedVersion) [$($_.Severity)]" } |
        Out-File (Join-Path $report "trivy-summary.txt") -Encoding utf8
      Bad "trivy: $($v.Count) HIGH/CRITICAL finding(s)"
    }
  } catch { Skip "trivy produced no report" }
} else { Skip "trivy not installed (sec-fetch)" }

# --------------------------------------------------------------------- summary
Write-Host ""
if ($issues -eq 0 -and $warnings -eq 0) { Write-Host "All checks passed." -ForegroundColor Green }
elseif ($issues -eq 0) { Write-Host "Passed with $warnings warning(s)." -ForegroundColor Yellow }
else { Write-Host "$issues issue(s), $warnings warning(s)." -ForegroundColor Red }
Write-Host "Reports: $report"
exit ([int]($issues -gt 0))
