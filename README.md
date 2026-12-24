<div dir="rtl">

# ASMAO GIFTS

موقع هدايا رقمية تفاعلية: ظرف مختوم بحرف من اسم المستلِم، تخرج منه الرسالة ببطء مع الموسيقى والقصاصات، ولوحة خاصة بالمتجر لإنشاء الهدايا.

## النشر على Cloudflare

1. من Cloudflare: Workers & Pages، ثم Create، ثم Import a repository، ثم اختيار هذا المستودع. يجب أن يكون تطبيق Cloudflare مثبّتًا على حساب GitHub حتى تصل التحديثات تلقائيًا.
2. أمر البناء `npm run build`، وأمر النشر `npx wrangler deploy`. تُنشأ قاعدة البيانات ومخزن الملفات تلقائيًا.
3. بعد النشر: Settings، ثم Runtime variables and secrets، ثم إضافة `ADMIN_PASSWORD` من نوع Secret، 10 أحرف على الأقل. متغيرات قسم Builds لا تصل إلى الموقع.
4. اللوحة على عنوان الموقع نفسه مع `/admin` في آخره.
5. لاستخدام نطاق خاص: تبويب Domains.

لتغيير كلمة المرور لاحقًا: إعدادات الـWorker، ثم Runtime variables and secrets، ثم `ADMIN_PASSWORD`. التغيير يُخرج كل الأجهزة المسجّلة.

## استخدام اللوحة

| القسم | ما فيه |
| --- | --- |
| **هدية جديدة** | الاسم، المناسبة، رسالة خاصة أو جاهزة، لون الظرف، الموسيقى، تاريخ المناسبة، أغنية الباركود، الصور، ومعاينة كاملة قبل الإنشاء |
| **الهدايا** | البحث، حالة الفتح، الإرسال عبر واتساب، نسخ الرابط، التعديل، الحذف |
| **الأصوات** | إضافة ملفات MP3 أو M4A أو WAV حتى 20 ميغابايت، وسماعها، وإعادة تسميتها، وحذفها |

كل رابط يفتح هدية واحدة فقط، ولا يوصل إلى اللوحة. من يملك الرابط يستطيع رؤية الهدية، فالرابط نفسه هو المفتاح.

</div>

---

## English

Interactive digital gifts: a sealed envelope engraved with the recipient's initial, a letter that rises slowly out of it with music and paper confetti, and a private dashboard for the shop.

**Deploy:** import this repository in Cloudflare (Workers & Pages), with build command `npm run build` and deploy command `npx wrangler deploy`. Then add `ADMIN_PASSWORD` (at least 10 characters) as a Secret under Settings → Runtime variables and secrets; build variables do not reach the site. Open `/admin` on the address you get. The database (D1) and file store (KV) are created on the first deploy; tables are created on the first request. The Cloudflare GitHub app must be installed for later pushes to deploy on their own.

**From a terminal:**

```sh
npm install
npm run deploy
npx wrangler secret put ADMIN_PASSWORD
```

**Local development:** copy `.dev.vars.example` to `.dev.vars`, set a password, then `npm run dev`. `npm test` runs the real Worker against an empty local database.

| Path | Content |
| --- | --- |
| `src/client` | the gift page: scenes, sound, paper physics |
| `src/admin` | the dashboard |
| `src/worker` | API, sign-in, storage, security headers |
| `src/shared` | rules shared by all three |
| `public` | artwork, wax letters, music |

**Security:** hashed sessions in an HttpOnly, Secure, SameSite=Strict cookie; sign-in attempts are limited; writes are accepted from the site's own pages only; file types are decided from their bytes; gift ids are random and excluded from search engines.

**Music:** the eleven built-in tracks are in `public/music`; the shop can add its own from the dashboard.
