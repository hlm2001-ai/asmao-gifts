import { BUILTIN_MUSIC, DEFAULT_MUSIC, ENVELOPES, LIMITS, OCCASIONS, cleanYouTube } from '../shared/options.js';
import { HttpError, line, paragraph, randomId, readBytes, sniff } from './util.js';

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS gifts (id TEXT PRIMARY KEY, recipient TEXT NOT NULL, sender TEXT NOT NULL, occasion TEXT NOT NULL, occasion_date TEXT, message TEXT NOT NULL, envelope TEXT NOT NULL, music TEXT NOT NULL, youtube TEXT, photos TEXT NOT NULL DEFAULT '[]', created INTEGER NOT NULL, updated INTEGER NOT NULL, opened_at INTEGER, opens INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS media (id TEXT PRIMARY KEY, kind TEXT NOT NULL, name TEXT NOT NULL DEFAULT '', type TEXT NOT NULL, size INTEGER NOT NULL, created INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, password_print TEXT NOT NULL, expires INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS attempts (ip TEXT NOT NULL, at INTEGER NOT NULL)`,
  // The first release had three other pieces.
  `UPDATE gifts SET music = '${DEFAULT_MUSIC}' WHERE music IN ('piano', 'harp', 'strings')`,
  `CREATE INDEX IF NOT EXISTS gifts_created ON gifts (created DESC)`,
];
let ready;
/** Creates the tables on the first request, so there is no separate database step to forget. */
export function prepare(env) {
  ready ??= env.DB.batch(SCHEMA.map((sql) => env.DB.prepare(sql))).catch((error) => { ready = undefined; throw error; });
  return ready;
}

const ID = /^[A-Za-z0-9]{16}$/;
export const isId = (value) => typeof value === 'string' && ID.test(value);

const shape = (row) => ({
  id: row.id, to: row.recipient, from: row.sender, occasion: row.occasion, date: row.occasion_date, message: row.message,
  envelope: row.envelope, music: row.music, youtube: row.youtube, photos: JSON.parse(row.photos),
});
const shapeAdmin = (row) => ({ ...shape(row), created: row.created, updated: row.updated, openedAt: row.opened_at, opens: row.opens });

export async function publicGift(env, id) {
  const row = isId(id) && await env.DB.prepare('SELECT * FROM gifts WHERE id = ?').bind(id).first();
  if (!row) throw new HttpError(404, 'gift_not_found');
  return shape(row);
}
export async function markOpened(env, id) {
  if (!isId(id)) throw new HttpError(404, 'gift_not_found');
  const done = await env.DB.prepare('UPDATE gifts SET opens = opens + 1, opened_at = COALESCE(opened_at, ?) WHERE id = ?').bind(Date.now(), id).run();
  if (!done.meta.changes) throw new HttpError(404, 'gift_not_found');
}
export async function listGifts(env) {
  const { results } = await env.DB.prepare('SELECT * FROM gifts ORDER BY created DESC LIMIT 2000').all();
  return results.map(shapeAdmin);
}
export async function oneGift(env, id) {
  const row = isId(id) && await env.DB.prepare('SELECT * FROM gifts WHERE id = ?').bind(id).first();
  if (!row) throw new HttpError(404, 'gift_not_found');
  return shapeAdmin(row);
}

async function validate(env, body) {
  const gift = {
    to: line(body.to, LIMITS.name), from: line(body.from, LIMITS.name), message: paragraph(body.message, LIMITS.message),
    occasion: body.occasion, envelope: body.envelope, date: null, music: body.music, youtube: null, photos: [],
  };
  if (!gift.to) throw new HttpError(422, 'missing_to');
  if (!gift.from) throw new HttpError(422, 'missing_from');
  if (!gift.message) throw new HttpError(422, 'missing_message');
  if (!OCCASIONS.includes(gift.occasion)) throw new HttpError(422, 'bad_occasion');
  if (!ENVELOPES.includes(gift.envelope)) throw new HttpError(422, 'bad_envelope');
  if (body.date) {
    const at = /^\d{4}-\d{2}-\d{2}$/.test(body.date) ? new Date(`${body.date}T00:00:00Z`) : null;
    if (!at || Number.isNaN(+at) || at.toISOString().slice(0, 10) !== body.date) throw new HttpError(422, 'bad_date');
    gift.date = body.date;
  }
  if (body.youtube) {
    gift.youtube = cleanYouTube(body.youtube);
    if (!gift.youtube) throw new HttpError(422, 'bad_youtube');
  }
  if (gift.music !== 'none' && !BUILTIN_MUSIC.includes(gift.music)) await needMedia(env, gift.music, 'sound', 'bad_music');
  const photos = Array.isArray(body.photos) ? body.photos : [];
  if (photos.length > LIMITS.photos) throw new HttpError(422, 'too_many_photos');
  for (const photo of photos) {
    await needMedia(env, photo?.id, 'photo', 'bad_photo');
    gift.photos.push({ id: photo.id, caption: line(photo.caption, LIMITS.caption) });
  }
  return gift;
}
async function needMedia(env, id, kind, code) {
  const found = isId(id) && await env.DB.prepare('SELECT 1 FROM media WHERE id = ? AND kind = ?').bind(id, kind).first();
  if (!found) throw new HttpError(422, code);
}

export async function saveGift(env, body, id) {
  const before = id ? await oneGift(env, id) : null;
  const g = await validate(env, body), now = Date.now();
  const values = [g.to, g.from, g.occasion, g.date, g.message, g.envelope, g.music, g.youtube, JSON.stringify(g.photos), now];
  if (before) {
    await env.DB.prepare('UPDATE gifts SET recipient=?, sender=?, occasion=?, occasion_date=?, message=?, envelope=?, music=?, youtube=?, photos=?, updated=? WHERE id=?').bind(...values, id).run();
    const kept = new Set(g.photos.map((p) => p.id));
    await dropMedia(env, before.photos.map((p) => p.id).filter((p) => !kept.has(p)));
  } else {
    id = randomId();
    await env.DB.prepare('INSERT INTO gifts (recipient, sender, occasion, occasion_date, message, envelope, music, youtube, photos, updated, created, id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)').bind(...values, now, id).run();
  }
  return oneGift(env, id);
}
export async function deleteGift(env, id) {
  const gift = await oneGift(env, id);
  await env.DB.prepare('DELETE FROM gifts WHERE id = ?').bind(id).run();
  await dropMedia(env, gift.photos.map((p) => p.id));
}

// ---- photos and sounds
export async function addMedia(env, request, kind, name) {
  const bytes = await readBytes(request, kind === 'sound' ? LIMITS.audioBytes : LIMITS.imageBytes);
  const found = sniff(bytes);
  if (!found || found.kind !== kind) throw new HttpError(415, kind === 'sound' ? 'not_audio' : 'not_image');
  const media = { id: randomId(), kind, name: line(name, LIMITS.sound), type: found.type, size: bytes.byteLength, created: Date.now() };
  if (kind === 'sound' && !media.name) throw new HttpError(422, 'missing_name');
  await env.MEDIA.put(media.id, bytes, { metadata: { type: media.type } });
  await env.DB.prepare('INSERT INTO media (id, kind, name, type, size, created) VALUES (?,?,?,?,?,?)').bind(media.id, kind, media.name, media.type, media.size, media.created).run();
  return media;
}
export async function listSounds(env) {
  const { results } = await env.DB.prepare(`SELECT m.id, m.name, m.type, m.size, m.created, (SELECT COUNT(*) FROM gifts g WHERE g.music = m.id) AS used FROM media m WHERE m.kind = 'sound' ORDER BY m.created DESC`).all();
  return results;
}
export async function renameSound(env, id, name) {
  const clean = line(name, LIMITS.sound);
  if (!clean) throw new HttpError(422, 'missing_name');
  const done = await env.DB.prepare(`UPDATE media SET name = ? WHERE id = ? AND kind = 'sound'`).bind(clean, id).run();
  if (!done.meta.changes) throw new HttpError(404, 'sound_not_found');
}
export async function deleteSound(env, id) {
  if (!isId(id) || !await env.DB.prepare(`SELECT 1 FROM media WHERE id = ? AND kind = 'sound'`).bind(id).first()) throw new HttpError(404, 'sound_not_found');
  // Gifts already sent keep playing music: they fall back to the first track.
  await env.DB.prepare(`UPDATE gifts SET music = ? WHERE music = ?`).bind(DEFAULT_MUSIC, id).run();
  await dropMedia(env, [id]);
}
async function dropMedia(env, ids) {
  for (const id of ids) {
    await env.DB.prepare('DELETE FROM media WHERE id = ?').bind(id).run();
    await env.MEDIA.delete(id);
  }
}
/** Removes photos that were uploaded for a gift nobody saved. */
export async function sweepPhotos(env) {
  const { results } = await env.DB.prepare(`SELECT id FROM media WHERE kind = 'photo' AND created < ? AND NOT EXISTS (SELECT 1 FROM gifts WHERE instr(photos, media.id) > 0) LIMIT 50`).bind(Date.now() - 2 * 864e5).all();
  await dropMedia(env, results.map((r) => r.id));
}

/** Serves a file, with byte ranges: iPhones refuse to play audio without them. */
export async function serveMedia(env, request, id) {
  const file = isId(id) ? await env.MEDIA.getWithMetadata(id, { type: 'arrayBuffer', cacheTtl: 3600 }) : null;
  if (!file?.value) throw new HttpError(404, 'not_found');
  const total = file.value.byteLength;
  const headers = { 'content-type': file.metadata?.type || 'application/octet-stream', 'accept-ranges': 'bytes', 'cache-control': 'private, max-age=86400', 'content-disposition': 'inline' };
  const range = (request.headers.get('range') || '').match(/^bytes=(\d*)-(\d*)$/);
  if (range && (range[1] || range[2])) {
    const start = range[1] ? Number(range[1]) : Math.max(0, total - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(Number(range[2]), total - 1) : total - 1;
    if (start >= total || start > end) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${total}` } });
    return new Response(request.method === 'HEAD' ? null : file.value.slice(start, end + 1), { status: 206, headers: { ...headers, 'content-range': `bytes ${start}-${end}/${total}`, 'content-length': String(end - start + 1) } });
  }
  return new Response(request.method === 'HEAD' ? null : file.value, { headers: { ...headers, 'content-length': String(total) } });
}
