# استوديو الستيكرات — Sticker Studio PWA

تطبيق ويب متكامل (PWA) جاهز للرفع والنشر المجاني على **GitHub Pages** لصناعة ستيكرات **تلجرام (Telegram)** و **واتساب (WhatsApp)** و **إنستغرام ستوري (Instagram)** بالكامل داخل المتصفح — بخصوصية كاملة وبدون الحاجة لسيرفر.

## المميزات

1. **عزل الخلفية الاحترافي**
   - عزل ذكي بالذكاء الاصطناعي داخل المتصفح (AI Background Removal — يُحمَّل عند الطلب فقط).
   - عزل تلقائي فوري للخلفيات السادة/البيضاء (Auto Corner Removal).
   - العصا السحرية (Magic Wand) مع تحكم بالحساسية (Tolerance)، تنعيم الحواف (Feather)، وإزالة متصلة أو شاملة للون.
   - ممحاة دقيقة وفرشاة استرجاع (Restore) لإعادة أي جزء من الصورة الأصلية!
2. **محوّل GIF إلى ستيكر متحرك**
   - يفك إطارات أي ملف GIF داخل المتصفح (`gifuct-js`).
   - تصدير إلى **واتساب Animated WebP شفاف (≤ 500KB)**.
   - تصدير إلى **تلجرام Video WebM (VP9 • حتى 3 ثواني)**.
   - قص الإطارات (Trim)، تعديل السرعة، تخفيف الإطارات، عزل لون الخلفية (Chroma Key)، وإضافة إطار أبيض متحرك!
3. **استيراد الخطوط العربية والأجنبية**
   - رفع ملفات `.ttf`, `.otf`, `.woff`, `.woff2` من أي موقع خطوط (مثل Arfonts أو Google Fonts أو DaFont).
   - استيراد خطوط مباشرة عبر اسم الخط من Google Fonts أو رابط خط مباشر.
   - حفظ دائم للخطوط المرفوعة داخل متصفحك (IndexedDB) + دعم كامل لتشكيل العربية RTL على الكانفاس.
4. **استيراد بكجات الستيكرات وفكها وتعديلها**
   - رفع ملفات `.zip` و `.wastickers` وصور متعددة وفك جميع الستيكرات لتعديلها وإعادة تصديرها.
   - استيراد عبر رابط مشاركة تلجرام (`https://t.me/addstickers/...`) باستخدام **Telegram Bot Token** مجاني (يُحفظ محلياً في متصفحك فقط) أو عبر **Cloudflare Worker** المرفق في مجلد `cloudflare-worker/worker.js` لتجاوز قيود CORS بالكامل!
5. **استوديو كامل لتعديل الصور (Photoshop + Snapseed)**
   - **مطّ وتغيير الحجم بحرية** (Stretch X & Stretch Y بشكل مستقل)، تكبير/تصغير، تدوير، قلب أفقي/عمودي، ميل/منظور (Skew/Perspective X & Y).
   - قص حر أو بنسب (`1:1`, `4:5`, `9:16`, `16:9`) + قص الفراغات الشفافة تلقائياً (Trim).
   - قوالب قص بأشكال: دائرة، أيقونة (Squircle)، قلب، نجمة، سداسي، فقاعة كلام، انفجار!
   - تعديلات Snapseed/Photoshop: Brightness, Exposure, Contrast, Highlights, Shadows, Fade, Saturation, Vibrance, Warmth, Tint, Hue, Clarity/Structure, Sharpen, Blur, Vignette, Film Grain, Sepia, B&W, Invert + 12 فلتر جاهز.
   - زر **قارن قبل/بعد** بالضغط المطوّل.
   - فرشاة رسم حر، نصوص عربية مع حدود وظل وخلفية كبسولة، إيموجي وعناصر جاهزة، إطار ستيكر أبيض/ملوّن (Cutout Outline) مع ظل ناعم.
   - طبقات (Layers) مع سحب وتحريك وترتيب، وتراجع/إعادة (`Ctrl+Z` / `Ctrl+Y`).
6. **تصدير متوافق مع كل المنصات**
   - تلجرام ثابت (512px PNG) ومتحرك (WebM ≤ 3s).
   - واتساب ثابت (512×512 WebP مضغوط تلقائياً تحت 100KB!) وملف `.wastickers` مع `tray_icon_96x96.png`.
   - إنستغرام ستوري (1080×1080 PNG شفاف) + زر **نسخ شفاف للحافظة**.

## التشغيل محلياً

```bash
npm install
npm run dev
```

## النشر على GitHub Pages (تلقائياً)

المشروع يحتوي على Workflow جاهز في `.github/workflows/deploy.yml`:

1. أنشئ مستودع (Repository) جديد على GitHub وارفع ملفات المشروع:
   ```bash
   git init
   git add .
   git commit -m "Initial Sticker Studio PWA"
   git branch -M main
   git remote add origin https://github.com/USERNAME/REPO.git
   git push -u origin main
   ```
2. افتح إعدادات المستودع على GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. بعد ثوانٍ سيظهر رابط موقعك المباشر (`https://USERNAME.github.io/REPO/`) ويعمل أيضاً كتطبيق PWA قابل للتثبيت على الهاتف والحاسبة!

## تفعيل Cloudflare Worker اختياري لاستيراد روابط تلجرام بدون قيود CORS

الكود جاهز داخل [cloudflare-worker/worker.js](./cloudflare-worker/worker.js):
1. أنشئ Worker مجاني في Cloudflare والصق الكود.
2. أضف Secret باسم `TELEGRAM_BOT_TOKEN` (تحصل عليه من `@BotFather`).
3. ضع رابط الـ Worker في نافذة **استيراد بكج → إعدادات روابط تلجرام**.

## الرخصة

MIT — حر للاستخدام الشخصي والتطوير والنشر على GitHub.
