import { HttpError, json, randomId, readJson, sameText, sha256 } from './util.js';

const COOKIE = '__Host-asmao';
const DAYS = 14, WINDOW = 15 * 60e3, TRIES_PER_IP = 6, TRIES_TOTAL = 60;

const passwordOf = (env) => {
  const password = env.ADMIN_PASSWORD || '';
  if (password.length < 10) throw new HttpError(503, 'password_not_set');
  return password;
};
const cookieToken = (request) => (request.headers.get('cookie') || '').match(/(?:^|;\s*)__Host-asmao=([\w-]{20,60})/)?.[1];
const setCookie = (value, age) => `${COOKIE}=${value}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict`;

export async function isAdmin(request, env) {
  const token = cookieToken(request);
  if (!token || (env.ADMIN_PASSWORD || '').length < 10) return false;
  const row = await env.DB.prepare('SELECT password_print, expires FROM sessions WHERE token_hash = ?').bind(await sha256(token)).first();
  // Changing the password signs every device out, because the stored print no longer matches.
  return Boolean(row && row.expires > Date.now() && row.password_print === await sha256(`print:${env.ADMIN_PASSWORD}`));
}

export async function login(request, env) {
  const password = passwordOf(env);
  const now = Date.now(), ip = await sha256(`ip:${request.headers.get('cf-connecting-ip') || 'local'}`);
  await env.DB.prepare('DELETE FROM attempts WHERE at < ?').bind(now - WINDOW).run();
  // Count the try before checking it, so parallel guesses cannot slip under the limit.
  await env.DB.prepare('INSERT INTO attempts (ip, at) VALUES (?, ?)').bind(ip, now).run();
  const tries = await env.DB.prepare('SELECT COUNT(*) AS total, SUM(ip = ?) AS mine FROM attempts').bind(ip).first();
  if (tries.mine > TRIES_PER_IP || tries.total > TRIES_TOTAL) throw new HttpError(429, 'too_many_tries');
  const body = await readJson(request, 2048);
  if (typeof body.password !== 'string' || !(await sameText(body.password, password))) throw new HttpError(401, 'wrong_password');

  const token = randomId(40);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM attempts WHERE ip = ?').bind(ip),
    env.DB.prepare('DELETE FROM sessions WHERE expires < ?').bind(now),
    env.DB.prepare('INSERT INTO sessions (token_hash, password_print, expires) VALUES (?, ?, ?)').bind(await sha256(token), await sha256(`print:${password}`), now + DAYS * 864e5),
  ]);
  return json({ ok: true }, 200, { 'set-cookie': setCookie(token, DAYS * 86400) });
}

export async function logout(request, env) {
  const token = cookieToken(request);
  if (token) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(token)).run();
  return json({ ok: true }, 200, { 'set-cookie': setCookie('', 0) });
}
