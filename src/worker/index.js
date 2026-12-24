import { isAdmin, login, logout } from './auth.js';
import * as store from './store.js';
import { HttpError, json, readJson } from './util.js';

const HEADERS = {
  'content-security-policy': "default-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'",
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'SAMEORIGIN',
  'referrer-policy': 'same-origin',
  'strict-transport-security': 'max-age=31536000',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
};
const secure = (response, extra = {}) => {
  const out = new Response(response.body, response);
  for (const [key, value] of Object.entries({ ...HEADERS, ...extra })) out.headers.set(key, value);
  return out;
};

export default {
  async fetch(request, env, ctx) {
    try {
      return secure(await route(request, env, ctx));
    } catch (error) {
      if (error instanceof HttpError) return secure(json({ error: error.code }, error.status));
      console.error(error);
      return secure(json({ error: 'server_error' }, 500));
    }
  },
};

async function page(request, env, file, status = 200) {
  const url = new URL(request.url);
  const asset = await env.ASSETS.fetch(new Request(new URL(`/${file}`, url), { method: 'GET' }));
  const html = new Response(request.method === 'HEAD' ? null : asset.body, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' } });
  if (url.pathname !== '/') html.headers.set('x-robots-tag', 'noindex, nofollow');
  // WhatsApp needs full addresses for the preview picture. Names never appear in the preview.
  return new HTMLRewriter().on('meta[property="og:image"]', { element(el) { el.setAttribute('content', `${url.origin}/art/share.jpg`); } }).transform(html);
}

async function route(request, env, ctx) {
  const { pathname, origin } = new URL(request.url);
  const { method } = request;
  const read = method === 'GET' || method === 'HEAD';

  if (!pathname.startsWith('/api/') && !pathname.startsWith('/media/')) {
    if (!read) throw new HttpError(405, 'method_not_allowed');
    if (pathname === '/' || pathname === '/preview') return page(request, env, 'index.html');
    if (/^\/g\/[A-Za-z0-9]+\/?$/.test(pathname)) return page(request, env, 'index.html');
    if (/^\/admin(\/.*)?$/.test(pathname)) return page(request, env, 'admin.html');
    if (!pathname.endsWith('.html')) {
      const asset = await env.ASSETS.fetch(request);
      if (asset.status < 400) return asset;
    }
    return page(request, env, 'index.html', 404);
  }

  await store.prepare(env);
  if (!read) {
    // Only our own pages may change anything.
    const from = request.headers.get('origin');
    if (from !== origin) throw new HttpError(403, 'wrong_origin');
  }

  const [, area, ...rest] = pathname.split('/');
  if (area === 'media' && read && rest.length === 1) return store.serveMedia(env, request, rest[0]);

  // ---- what a recipient can reach: one gift, by its secret id
  if (rest[0] === 'gifts' && rest[1]) {
    if (rest.length === 2 && read) return json(await store.publicGift(env, rest[1]));
    if (rest.length === 3 && rest[2] === 'opened' && method === 'POST') {
      if (!(await isAdmin(request, env))) await store.markOpened(env, rest[1]); // the shop's own checks do not count
      return json({ ok: true });
    }
  }

  if (rest[0] !== 'admin') throw new HttpError(404, 'not_found');
  if (rest[1] === 'login' && method === 'POST') return login(request, env);
  if (rest[1] === 'logout' && method === 'POST') return logout(request, env);

  // ---- everything below needs a signed-in shop owner
  if (!(await isAdmin(request, env))) throw new HttpError(401, 'signed_out');
  const [, section, id] = rest;
  if (rest.length > 3) throw new HttpError(404, 'not_found');

  if (section === 'session' && read) return json({ ok: true });
  if (section === 'gifts') {
    if (!id && read) { ctx.waitUntil(store.sweepPhotos(env).catch(console.error)); return json(await store.listGifts(env)); }
    if (!id && method === 'POST') return json(await store.saveGift(env, await readJson(request)), 201);
    if (id && read) return json(await store.oneGift(env, id));
    if (id && method === 'PUT') return json(await store.saveGift(env, await readJson(request), id));
    if (id && method === 'DELETE') { await store.deleteGift(env, id); return json({ ok: true }); }
  }
  if (section === 'photos' && !id && method === 'POST') return json(await store.addMedia(env, request, 'photo', ''), 201);
  if (section === 'sounds') {
    if (!id && read) return json(await store.listSounds(env));
    if (!id && method === 'POST') {
      let name = '';
      try { name = decodeURIComponent(request.headers.get('x-name') || ''); } catch { /* an unreadable name counts as missing */ }
      return json(await store.addMedia(env, request, 'sound', name), 201);
    }
    if (id && method === 'PATCH') { await store.renameSound(env, id, (await readJson(request)).name); return json({ ok: true }); }
    if (id && method === 'DELETE') { await store.deleteSound(env, id); return json({ ok: true }); }
  }
  throw new HttpError(404, 'not_found');
}
