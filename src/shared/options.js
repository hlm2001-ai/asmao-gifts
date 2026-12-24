// Everything the dashboard, the gift page and the Worker must agree on.
export const OCCASIONS = ['birthday', 'graduation', 'wedding', 'congrats', 'thanks', 'love', 'surprise'];
export const ENVELOPES = ['orange', 'yellow', 'beige'];
export const BUILTIN_MUSIC = Array.from({ length: 11 }, (_, i) => `track-${String(i + 1).padStart(2, '0')}`);
export const DEFAULT_MUSIC = BUILTIN_MUSIC[0];
/** Where customers reach the shop. */
export const SHOP = { instagram: 'https://www.instagram.com/asmao_.om', whatsapp: 'https://wa.me/96872480588' };
export const MAKER = { name: 'HLM Verse', year: 2026, handle: '@thehlmverse', url: 'https://www.instagram.com/thehlmverse' };
export const LIMITS = { name: 40, message: 1200, caption: 40, sound: 60, photos: 6, audioBytes: 20 * 1024 * 1024, imageBytes: 5 * 1024 * 1024 };

const SEAL = new Set([...'ابتثجحخدذرزسشصضطظعغفقكلمنهويأإآ', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']);

/** The letter pressed into the wax: the first letter of the name, skipping titles such as «أ.» or «د.». */
export function sealLetter(name = '') {
  const plain = String(name).normalize('NFKC').replace(/[\u064B-\u065F\u0670\u0640]/g, '').trim();
  const bare = plain.replace(/^(?:[\p{L}]{1,2}\s*[./]\s*)+(?=\p{L})/u, '');
  for (const raw of bare) {
    let ch = raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').toUpperCase();
    ch = { ى: 'ي', ئ: 'ي', ؤ: 'و', ة: 'ه', ء: 'أ', ٱ: 'ا', ی: 'ي', ک: 'ك' }[ch] ?? ch;
    if (SEAL.has(ch)) return ch;
  }
  return '♥';
}
export const sealUrl = (name) => `/seal/${sealLetter(name).codePointAt(0).toString(16).padStart(4, '0')}.webp`;

/** Accepts only real YouTube addresses and returns a clean https link, or null. */
export function cleanYouTube(value) {
  if (!value) return null;
  let url;
  const text = String(value).trim();
  try { url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`); } catch { return null; }
  const host = url.hostname.toLowerCase().replace(/^(www|m)\./, '');
  let id = null;
  if (host === 'youtu.be') id = url.pathname.split('/')[1];
  else if (host === 'youtube.com' || host === 'music.youtube.com') {
    id = url.pathname === '/watch' ? url.searchParams.get('v') : (url.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/) || [])[1];
  }
  return id && /^[\w-]{11}$/.test(id) ? `https://youtu.be/${id}` : null;
}
