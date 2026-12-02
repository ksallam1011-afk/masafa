# مسافة — تتبع العادات اليومية

موقع عربي RTL هادي لتسجيل العادات اليومية، مبني بـ **Astro 7** و **TypeScript** و CSS عادي بدون أي مكتبات UI أو Tailwind.

## التشغيل

```bash
# إنشاء مشروع Astro جديد (نفس الإعدادات)
npm create astro@latest masafa -- --template minimal --typescript strict

cd masafa
npm install

# تشغيل التطوير
npm run dev

# بناء نسخة الإنتاج
npm run build

# معاينة نسخة الإنتاج
npm run preview

# فحص TypeScript
npm run check
```

يفتح `npm run dev` الموقع على `http://localhost:4321` افتراضياً.

## المميزات

- إضافة وتعديل وحذف عادة (اسم + إيموجي + لون).
- زر **«عملتها النهارده ✓»** مع إمكانية التراجع.
- خريطة حرارية لآخر ١٢ أسبوع، ودرجة اللون بتغمق مع طول السلسلة.
- السلسلة الحالية، أطول سلسلة، ونسبة الالتزام خلال آخر ٣٠ يوم.
- رسائل تشجيع مختلفة حسب طول السلسلة.
- حفظ آمن في `localStorage` مع تعامل مع الفشل أو عدم توفر التخزين.
- تاريخ اليوم بيتحسب بالتوقيت المحلي بصيغة `YYYY-MM-DD` (من غير UTC).
- أنيميشن نبض خفيف عند التسجيل + احترام `prefers-reduced-motion`.
- وضع فاتح/داكن تلقائي حسب `prefers-color-scheme`.
- تصميم متجاوب بالكامل للموبايل.

## الهيكل

```
src/
  layouts/Layout.astro        # HTML الأساسي، RTL، خط Cairo، متغيرات الألوان
  pages/index.astro           # الصفحة الرئيسية
  components/
    Header.astro              # العنوان + الشعار + تاريخ اليوم
    HabitForm.astro           # نموذج إضافة عادة
    HabitList.astro           # بطاقات العادات + كل منطق التفاعل
    Heatmap.astro             # الخريطة الحرارية (تُرسم عبر JS)
  scripts/
    storage.ts                # قراءة/كتابة localStorage بشكل آمن
    habits.ts                 # دوال العادات والتواريخ والسلاسل
```

## ملاحظات تقنية

- التواريخ المحلية بتتبني بـ `new Date(y, m - 1, d)` وبتتخزن نصياً `YYYY-MM-DD`، عشان تغيّر اليوم ما يحصلش بسبب فروق التوقيت.
- السلسلة الحالية لا تُكسر قبل نهاية اليوم: لو النهارده لسه مش مسجّل، الحساب بيبدأ من إمبارح.
- كل عمليات التخزين داخل `try/catch`، وفيه بانر بيظهر لو المتصفح رافض أو مش قادر يحفظ.
- الخريطة الحرارية والأرقام بتترسم من البيانات الموجودة في الذاكرة مباشرة، حتى لو الحفظ المحلي فشل.

## الأمان

المشروع متظبط بـ `sec-init` (CodeQL + Semgrep + Gitleaks + OSV + Trivy + Dependabot + DAST). شغّل:

```bash
npm run security
```

## النشر

الموقع منشور على Cloudflare Pages: <https://masafa.pages.dev>

```bash
npm run build
npx wrangler pages deploy dist --project-name masafa --branch main
```

- `public/_headers` بيضيف رؤوس الأمان (CSP، منع التأطير، HSTS، سياسة الأذونات) وتخزين مؤقت للملفات الثابتة.
- `src/pages/404.astro` بيرجّع صفحة خطأ حقيقية بكود 404 لأي مسار غير موجود.

