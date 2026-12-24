const AR = {
  gift: 'وصلتك هدية', to: 'إلى', from: 'من', receive: 'استلام الهدية', message: 'وصلتك رسالة', touch: 'المس الختم لتنفتح الرسالة', openSeal: 'فتح الرسالة',
  moments: 'لحظات لا تُنسى', song: 'أغنية مهداة إليك', songHint: 'امسح الباركود أو المسه لسماع الأغنية', songOpen: 'فتح الأغنية على YouTube',
  again: 'فتح الهدية من جديد', keep: 'الاحتفاظ بالرسالة', keeping: 'جارٍ تجهيز الصورة…', keepFail: 'تعذّر حفظ الصورة. يمكن أخذ لقطة للشاشة.',
  mute: 'كتم الصوت', unmute: 'تشغيل الصوت', other: 'EN', otherLabel: 'English',
  missing: 'هذه الهدية غير متاحة', missingHint: 'ربما حُذفت، أو أن الرابط غير مكتمل. اطلب الرابط من المرسِل مرة أخرى.',
  failed: 'تعذّر تحميل الهدية', failedHint: 'تحقّق من الاتصال بالإنترنت، ثم أعد المحاولة.', retry: 'إعادة المحاولة',
  home: 'هدايا رقمية تُفتح برابط خاص', homeHint: 'افتح الرابط الذي وصلك لترى هديتك.', photo: 'صورة',
  shop: 'تواصل مع هدايا أسماو', instagram: 'إنستغرام', whatsapp: 'واتساب',
  occasion: { birthday: 'عيد ميلاد', graduation: 'تخرّج', wedding: 'زواج', congrats: 'تهنئة', thanks: 'تقدير', love: 'محبة', surprise: 'مفاجأة' },
  greeting: { birthday: 'كل عام وأنت بخير', graduation: 'مبارك التخرّج', wedding: 'ألف مبارك الزواج', congrats: 'ألف مبارك', thanks: 'شكرًا من القلب', love: 'من القلب إلى القلب', surprise: 'مفاجأة لك' },
  sign: { birthday: 'بكل الحب', graduation: 'بكل الفخر', wedding: 'مع أجمل الأمنيات', congrats: 'مع أجمل الأمنيات', thanks: 'بكل التقدير', love: 'بكل الحب', surprise: 'بكل المودة' },
};
const EN = {
  gift: 'A gift for you', to: 'To', from: 'From', receive: 'Receive the gift', message: 'You have a letter', touch: 'Touch the seal to open it', openSeal: 'Open the letter',
  moments: 'Moments to keep', song: 'A song for you', songHint: 'Scan the code or touch it to listen', songOpen: 'Open the song on YouTube',
  again: 'Open the gift again', keep: 'Keep the letter', keeping: 'Preparing the picture…', keepFail: 'The picture could not be saved. A screenshot works too.',
  mute: 'Mute', unmute: 'Turn sound on', other: 'عربي', otherLabel: 'العربية',
  missing: 'This gift is not available', missingHint: 'It may have been removed, or the link is incomplete. Ask the sender for the link again.',
  failed: 'The gift could not load', failedHint: 'Check your connection, then try again.', retry: 'Try again',
  home: 'Digital gifts, opened with a private link', homeHint: 'Open the link you received to see your gift.', photo: 'Photo',
  shop: 'Get in touch with Asmao Gifts', instagram: 'Instagram', whatsapp: 'WhatsApp',
  occasion: { birthday: 'Birthday', graduation: 'Graduation', wedding: 'Wedding', congrats: 'Congratulations', thanks: 'Appreciation', love: 'Love', surprise: 'Surprise' },
  greeting: { birthday: 'Happy birthday', graduation: 'Congratulations', wedding: 'Happily ever after', congrats: 'Congratulations', thanks: 'Thank you', love: 'From the heart', surprise: 'A surprise for you' },
  sign: { birthday: 'With love', graduation: 'So proud of you', wedding: 'Best wishes', congrats: 'Best wishes', thanks: 'With gratitude', love: 'With love', surprise: 'Warmly' },
};
const stored = () => { try { return localStorage.getItem('asmao-lang'); } catch { return null; } };
export let lang = stored() === 'en' ? 'en' : 'ar';
export const t = () => (lang === 'en' ? EN : AR);
export function setLang(next) {
  lang = next;
  try { localStorage.setItem('asmao-lang', next); } catch { /* private browsing */ }
  document.documentElement.lang = next; document.documentElement.dir = next === 'en' ? 'ltr' : 'rtl';
}
export function dateParts(iso) {
  if (!iso) return null;
  const date = new Date(`${iso}T12:00:00Z`), locale = lang === 'en' ? 'en-GB' : 'ar-OM-u-nu-latn-ca-gregory';
  return { day: String(date.getUTCDate()), month: new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' }).format(date) };
}
