# Security Policy

## Supported versions

| Version | Supported |
| ------- | --------- |
| latest `main` | ✅ |
| older tags | ❌ (use `main`) |

## Reporting a vulnerability

Please **do not** open a public issue for security problems.

- Email: security@example.com *(replace with a real address before publishing)*
- Or open a private report: **Security → Advisories → Report a vulnerability**

Include: affected page/endpoint, reproduction steps, impact, and the version/commit.
You can expect an initial reply within 72 hours.

## What runs automatically

| Layer | Tool | Where |
|---|---|---|
| SAST (JS/TS/Python) | CodeQL `security-extended` | `.github/workflows/codeql.yml` |
| SAST rules | Semgrep (`p/default`, `p/owasp-top-ten`) | `.github/workflows/security.yml` |
| Python SAST | Bandit | `.github/workflows/security.yml` |
| Dependencies | OSV-Scanner + `npm audit` + Trivy | `.github/workflows/security.yml` |
| Secrets | Gitleaks (full git history) | `.github/workflows/security.yml` |
| Updates | Dependabot (npm, pip, actions) | `.github/dependabot.yml` |

Locally: `pwsh tools/security/audit.ps1` (see `tools/security/README.md`).

## Secrets hygiene

- Never commit `.env*` files; only `.env.example` with placeholder values.
- Rotate any key that ever appeared in a commit — removing it later does not undo the leak.
