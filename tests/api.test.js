// Runs the real Worker locally with an empty database, then talks to it the way a browser would.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { cleanYouTube, sealLetter } from '../src/shared/options.js';

const PORT = 8791, BASE = `http://localhost:${PORT}`, PASSWORD = 'test-password-123', data = mkdtempSync(join(tmpdir(), 'asmao-'));
let server, cookie;
const start = async (password = PASSWORD) => {
  server = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--inspector-port', '0', '--persist-to', data, '--var', `ADMIN_PASSWORD:${password}`], { detached: true, stdio: 'ignore' });
  for (let i = 0; i < 120; i++) { try { if ((await fetch(`${BASE}/`)).ok) return; } catch { /* still starting */ } await new Promise((r) => setTimeout(r, 250)); }
  throw new Error('wrangler did not start');
};
const stop = async () => { const gone = new Promise((r) => server.once('exit', r)); process.kill(-server.pid, 'SIGTERM'); await gone; await new Promise((r) => setTimeout(r, 500)); };
before(() => start());
after(async () => { await stop(); rmSync(data, { recursive: true, force: true }); });

const call = (method, path, { body, raw, headers = {}, as = cookie, origin = BASE } = {}) => fetch(BASE + path, {
  method, body: raw ?? (body && JSON.stringify(body)), redirect: 'manual',
  headers: { ...(origin && { origin }), ...(as && { cookie: as }), ...(body && { 'content-type': 'application/json' }), ...headers },
});
const signIn = (password) => call('POST', '/api/admin/login', { body: { password }, as: null });
const GIFT = { to: 'نور', from: 'سارة', occasion: 'birthday', date: '2026-12-23', message: 'كل عام وأنت بخير', envelope: 'orange', music: 'track-01', youtube: '', photos: [] };
const make = async (over) => (await call('POST', '/api/admin/gifts', { body: { ...GIFT, ...over } })).json();
const MP3 = new Uint8Array(5000).fill(7); MP3.set([0x49, 0x44, 0x33]);
const JPG = new Uint8Array(900).fill(1); JPG.set([0xff, 0xd8, 0xff]);

test('the dashboard is closed without a session', async () => {
  for (const [method, path] of [['GET', 'session'], ['GET', 'gifts'], ['POST', 'gifts'], ['GET', 'gifts/abc'], ['PUT', 'gifts/abc'], ['DELETE', 'gifts/abc'], ['POST', 'photos'], ['GET', 'sounds'], ['POST', 'sounds'], ['PATCH', 'sounds/x'], ['DELETE', 'sounds/x']]) {
    assert.equal((await call(method, `/api/admin/${path}`, { as: null })).status, 401, `${method} ${path}`);
    assert.equal((await call(method, `/api/admin/${path}`, { as: '__Host-asmao=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' })).status, 401);
  }
});

test('signing in gives a locked-down cookie', async () => {
  assert.equal((await signIn('nope')).status, 401);
  const reply = await signIn(PASSWORD), set = reply.headers.get('set-cookie');
  assert.equal(reply.status, 200);
  for (const part of ['HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/']) assert.match(set, new RegExp(part));
  cookie = set.split(';')[0];
  assert.equal((await call('GET', '/api/admin/session')).status, 200);
});

test('another website cannot change anything', async () => {
  for (const origin of ['https://evil.example', null]) assert.equal((await call('POST', '/api/admin/gifts', { body: GIFT, origin })).status, 403);
});

test('a gift is saved, read, edited and deleted', async () => {
  const made = await make({ youtube: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=4' });
  assert.match(made.id, /^[A-Za-z0-9]{16}$/); assert.equal(made.youtube, 'https://youtu.be/dQw4w9WgXcQ');
  const seen = await (await call('GET', `/api/gifts/${made.id}`, { as: null })).json();
  assert.equal(seen.to, 'نور'); for (const key of ['created', 'opens', 'openedAt']) assert.ok(!(key in seen), key);
  assert.equal((await call('PUT', `/api/admin/gifts/${made.id}`, { body: { ...GIFT, to: 'ريم' } })).status, 200);
  assert.equal((await (await call('GET', `/api/gifts/${made.id}`, { as: null })).json()).to, 'ريم');
  assert.equal((await call('DELETE', `/api/admin/gifts/${made.id}`)).status, 200);
  assert.equal((await call('GET', `/api/gifts/${made.id}`, { as: null })).status, 404);
});

test('a link reaches one gift only, and touching its seal marks it opened', async () => {
  const one = await make({ to: 'أ' });
  assert.equal((await call('GET', '/api/gifts', { as: null })).status, 404);
  assert.equal((await call('GET', '/api/gifts/%27%20OR%201=1', { as: null })).status, 404);
  await call('GET', `/api/gifts/${one.id}`, { as: null });
  assert.equal((await (await call('GET', `/api/admin/gifts/${one.id}`)).json()).openedAt, null); // loading the link is not opening it
  await call('POST', `/api/gifts/${one.id}/opened`, { as: null });
  await call('POST', `/api/gifts/${one.id}/opened`); // the shop's own opening counts as well
  const now = await (await call('GET', `/api/admin/gifts/${one.id}`)).json();
  assert.equal(now.opens, 2); assert.ok(now.openedAt);
});

test('wrong values are refused with a clear reason', async () => {
  for (const [over, code] of [[{ to: ' ' }, 'missing_to'], [{ from: '' }, 'missing_from'], [{ message: '' }, 'missing_message'], [{ occasion: 'x' }, 'bad_occasion'], [{ envelope: 'red' }, 'bad_envelope'], [{ date: '2026-02-31' }, 'bad_date'], [{ youtube: 'https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ' }, 'bad_youtube'], [{ music: 'missing' }, 'bad_music'], [{ photos: [{ id: 'x' }] }, 'bad_photo']]) {
    const reply = await call('POST', '/api/admin/gifts', { body: { ...GIFT, ...over } });
    assert.equal(reply.status, 422); assert.equal((await reply.json()).error, code);
  }
});

test('sounds: add, use, rename, stream and delete', async () => {
  const add = (raw, name = 'لحن المساء') => call('POST', '/api/admin/sounds', { raw, headers: { 'x-name': encodeURIComponent(name) } });
  assert.equal((await add(JPG)).status, 415); assert.equal((await add(new TextEncoder().encode('<script>alert(1)</script>'))).status, 415);
  assert.equal((await add(MP3, '')).status, 422);
  assert.equal((await add(new Uint8Array(20 * 1024 * 1024 + 1).fill(255))).status, 413);
  const sound = await (await add(MP3)).json(); assert.equal(sound.name, 'لحن المساء');
  const gift = await make({ music: sound.id });
  assert.equal((await (await call('GET', '/api/admin/sounds')).json())[0].used, 1);
  const part = await call('GET', `/media/${sound.id}`, { as: null, headers: { range: 'bytes=0-1' } });
  assert.equal(part.status, 206); assert.equal(part.headers.get('content-range'), 'bytes 0-1/5000'); assert.equal((await part.arrayBuffer()).byteLength, 2);
  assert.equal((await call('GET', `/media/${sound.id}`, { headers: { range: 'bytes=9000-' } })).status, 416);
  assert.equal((await call('PATCH', `/api/admin/sounds/${sound.id}`, { body: { name: 'لحن الصباح' } })).status, 200);
  assert.equal((await (await call('GET', '/api/admin/sounds')).json())[0].name, 'لحن الصباح');
  assert.equal((await call('DELETE', `/api/admin/sounds/${sound.id}`)).status, 200);
  assert.equal((await (await call('GET', `/api/gifts/${gift.id}`)).json()).music, 'track-01');
  assert.equal((await call('GET', `/media/${sound.id}`)).status, 404);
});

test('photos leave with their gift', async () => {
  const photo = await (await call('POST', '/api/admin/photos', { raw: JPG })).json();
  const gift = await make({ photos: [{ id: photo.id, caption: 'أجمل ضحكة' }] });
  assert.equal((await call('GET', `/media/${photo.id}`, { as: null })).headers.get('content-type'), 'image/jpeg');
  await call('DELETE', `/api/admin/gifts/${gift.id}`);
  assert.equal((await call('GET', `/media/${photo.id}`, { as: null })).status, 404);
});

test('pages carry security headers and hide gifts from search engines', async () => {
  const page = await call('GET', '/g/abcdefgh23456789', { as: null });
  assert.equal(page.status, 200); assert.match(page.headers.get('x-robots-tag'), /noindex/); assert.match(page.headers.get('content-security-policy'), /default-src 'self'/);
  const html = await page.text(); assert.ok(html.includes(`${BASE}/art/share.jpg`)); assert.ok(!html.includes('/admin'));
  assert.equal((await call('GET', '/nothing-here', { as: null })).status, 404);
});

test('names, titles and song links are read correctly', () => {
  for (const [name, letter] of [['نور', 'ن'], ['أ. منى', 'م'], ['د. خالد', 'خ'], ['Émile', 'E'], ['سارة', 'س'], ['🌙', '♥'], ['', '♥'], ['إيمان', 'إ']]) assert.equal(sealLetter(name), letter, name);
  assert.equal(cleanYouTube('youtube.com/shorts/dQw4w9WgXcQ'), 'https://youtu.be/dQw4w9WgXcQ'); assert.equal(cleanYouTube('javascript:alert(1)'), null);
});

test('data survives a restart, and a new password signs everyone out', async () => {
  const gift = await make({ to: 'جواهر' });
  await stop(); await start('another-password-456');
  assert.equal((await (await call('GET', `/api/gifts/${gift.id}`, { as: null })).json()).to, 'جواهر');
  assert.equal((await call('GET', '/api/admin/session')).status, 401);
});

test('guessing the password is cut off', async () => {
  const codes = []; for (let i = 0; i < 8; i++) codes.push((await signIn(`guess-${i}`)).status);
  assert.deepEqual(codes.slice(0, 6), Array(6).fill(401)); assert.equal(codes[7], 429);
  assert.equal((await signIn('another-password-456')).status, 429);
});
