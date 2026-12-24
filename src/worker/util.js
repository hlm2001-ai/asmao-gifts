const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'; // 57 signs, no look-alikes

/** Unguessable id. 16 signs carry more than 90 bits. */
export function randomId(length = 16) {
  let out = '';
  while (out.length < length) {
    for (const byte of crypto.getRandomValues(new Uint8Array(length * 2))) {
      if (byte < 228 && out.length < length) out += ALPHABET[byte % 57]; // 228 = 57 × 4, keeps it unbiased
    }
  }
  return out;
}

const encoder = new TextEncoder();
export async function sha256(text) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Compares digests so the time taken says nothing about the text or its length. */
export async function sameText(a, b) {
  const [x, y] = await Promise.all([sha256(a), sha256(b)]);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return diff === 0;
}

export class HttpError extends Error {
  constructor(status, code) { super(code); this.status = status; this.code = code; }
}
export const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });

export async function readJson(request, max = 32 * 1024) {
  if (!(request.headers.get('content-type') || '').startsWith('application/json')) throw new HttpError(415, 'bad_request');
  const text = await request.text();
  if (text.length > max) throw new HttpError(413, 'too_large');
  try {
    const data = JSON.parse(text);
    if (data && typeof data === 'object' && !Array.isArray(data)) return data;
  } catch { /* falls through */ }
  throw new HttpError(400, 'bad_request');
}

/** Reads a body while enforcing the limit, whatever content-length claims. */
export async function readBytes(request, max) {
  if (Number(request.headers.get('content-length') || 0) > max) throw new HttpError(413, 'too_large');
  if (!request.body) throw new HttpError(400, 'empty_file');
  const parts = []; let size = 0;
  for await (const chunk of request.body) {
    size += chunk.byteLength;
    if (size > max) throw new HttpError(413, 'too_large');
    parts.push(chunk);
  }
  if (!size) throw new HttpError(400, 'empty_file');
  const all = new Uint8Array(size); let at = 0;
  for (const part of parts) { all.set(part, at); at += part.byteLength; }
  return all;
}

const ascii = (b, from, to) => String.fromCharCode(...b.subarray(from, to));
/** Decides the type from the file's own bytes, never from its name. */
export function sniff(b) {
  if (ascii(b, 0, 3) === 'ID3' || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0 && (b[1] & 0x06) === 0x02)) return { kind: 'sound', type: 'audio/mpeg' };
  if (ascii(b, 4, 8) === 'ftyp' && /^(M4A |M4B |mp42|isom|iso2|dash|mp41)/.test(ascii(b, 8, 12))) return { kind: 'sound', type: 'audio/mp4' };
  if (b[0] === 0xff && (b[1] & 0xf6) === 0xf0) return { kind: 'sound', type: 'audio/aac' };
  if (ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 12) === 'WAVE') return { kind: 'sound', type: 'audio/wav' };
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { kind: 'photo', type: 'image/jpeg' };
  if (ascii(b, 1, 4) === 'PNG' && b[0] === 0x89) return { kind: 'photo', type: 'image/png' };
  if (ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 12) === 'WEBP') return { kind: 'photo', type: 'image/webp' };
  return null;
}

/** One line of plain text: no control or direction-override characters. */
export function line(value, max) {
  return String(value ?? '').normalize('NFC').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}
export function paragraph(value, max) {
  return String(value ?? '').normalize('NFC').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);
}
