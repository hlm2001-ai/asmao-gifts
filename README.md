<div dir="rtl">

# ASMAO GIFTS

موقع هدايا رقمية تفاعلية: ظرف مختوم بحرف من اسم المستلِم، تخرج منه الرسالة ببطء مع الموسيقى والقصاصات، ولوحة خاصة بالمتجر لإنشاء الهدايا.

## النشر على Cloudflare

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hlm2001-ai/asmao-gifts)

1. اضغط الزر أعلاه، وسجّل الدخول إلى Cloudflare وGitHub.
2. عند طلب `ADMIN_PASSWORD` اكتب كلمة مرور قوية للوحة، 10 أحرف على الأقل. لا تشاركها مع أحد.
3. اضغط Deploy. تُنشأ قاعدة البيانات ومخزن الملفات تلقائيًا.
4. بعد انتهاء النشر يظهر رابط الموقع. اللوحة على العنوان نفسه مع `/admin` في آخره.
5. لاستخدام نطاق خاص: من إعدادات الـWorker في Cloudflare، ثم Domains.

لتغيير كلمة المرور لاحقًا: إعدادات الـWorker، ثم Variables and Secrets، ثم `ADMIN_PASSWORD`. التغيير يُخرج كل الأجهزة المسجّلة.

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

**Deploy:** use the button above, choose an `ADMIN_PASSWORD` of at least 10 characters, and open `/admin` on the address you get. The database (D1) and file store (KV) are created on the first deploy; tables are created on the first request.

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

**Music:** the three built-in pieces were composed for this project and rendered with the FluidR3 GM sound font (MIT licence).
