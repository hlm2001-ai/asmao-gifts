import '../styles/gift.css';
import QRCode from 'qrcode';
import { BUILTIN_MUSIC, sealUrl, SHOP } from '../shared/options.js';
import { isMuted, prepareMusic, setMuted, sound, startMusic, stopMusic, unlockSound } from './audio.js';
import { fit, h, icon, wait } from './dom.js';
import { dateParts, lang, setLang, t } from './i18n.js';
import { scallop } from './scallop.js';

const app = document.getElementById('app');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const preview = location.pathname === '/preview';
const giftId = (location.pathname.match(/^\/g\/([A-Za-z0-9]+)/) || [])[1];
const unit = () => { const probe = h('i', { style: 'position:absolute;visibility:hidden;width:calc(100 * var(--u))' }); document.body.append(probe); const u = probe.getBoundingClientRect().width / 100; probe.remove(); return u; };
const edge = (el, bump, inset, colours) => scallop(el, { ...colours, bump: () => bump * unit(), inset: () => inset * unit() });
const ORNAMENT = '<path d="M74 11C60 1 50 3 46 9s4 9 8 5M74 11C54 20 32 8 4 12M96 11c14-10 24-8 28-2s-4 9-8 5M96 11c20 9 42-3 70 1"/><path d="M85 17c-5-4-7-6-6-9s5-3 6 0c1-3 5-3 6 0s-1 5-6 9z" fill="currentColor" stroke="none"/>';
const ornament = () => { const s = document.createElement('span'); s.innerHTML = `<svg class="orn" viewBox="0 0 170 22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">${ORNAMENT}</svg>`; return s.firstChild; };
const picture = (src, cls, alt = '', w, ht) => h('img', { class: cls, src, alt, width: String(w), height: String(ht), decoding: 'async' });
const bow = () => picture('/art/bow.webp', 'bow', '', 800, 800);
const logo = () => picture('/art/logo.webp', 'logo', 'ASMAO GIFTS', 872, 929);

const SOUND_ON = '<path d="M4 10v4h3.5L12 18V6L7.500 10H4z"/><path d="M15.5 9.2a4 4 0 0 1 0 5.6M18 6.8a7.4 7.4 0 0 1 0 10.4"/>';
const SOUND_OFF = '<path d="M4 10v4h3.500L12 18V6L7.500 10H4z"/><path d="M16 9.500l5 5M21 9.500l-5 5"/>';

const INSTAGRAM = '<rect x="3.500" y="3.500" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17" cy="7" r=".6" fill="currentColor"/>';
const WHATSAPP = '<path d="M3.800 20.200l1.200-4.100a8.300 8.300 0 1 1 3.100 3z"/><path d="M9 8.300c.3-.6 1-.6 1.300 0l.6 1.300c.1.300 0 .6-.2.800l-.5.500c.6 1.300 1.600 2.300 2.900 2.900l.5-.5c.2-.2.5-.3.8-.2l1.300.6c.6.300.6 1 .1 1.400-.8.800-1.800.9-2.900.5-2-.8-3.700-2.500-4.400-4.400-.3-1.100-.2-2.100.5-2.900z" fill="currentColor" stroke="none"/>';
/** The shop's own pages, open to anyone who has the gift or lands on the home page. */
function shopLinks() {
  const link = (name, paths) => h('a', { class: 'button', href: SHOP[name], target: '_blank', rel: 'noopener' }, icon(paths, 22), t()[name]);
  return h('nav', { class: 'shop', 'aria-label': t().shop }, h('p', { class: 'body' }, t().shop), h('div', {}, link('instagram', INSTAGRAM), link('whatsapp', WHATSAPP)));
}

let gift, stageName = 'arrive', confetti, confettiReady, build = 0, run = 0;

function bar(withSound = true) {
  const mute = h('button', { type: 'button', onclick: () => { setMuted(!isMuted()); paint(); } });
  const paint = () => { mute.replaceChildren(icon(isMuted() ? SOUND_OFF : SOUND_ON)); mute.setAttribute('aria-label', isMuted() ? t().unmute : t().mute); mute.setAttribute('aria-pressed', String(isMuted())); };
  paint();
  return h('div', { class: 'bar' }, withSound ? mute : h('span'), h('button', { type: 'button', lang: lang === 'en' ? 'ar' : 'en', 'aria-label': t().otherLabel, onclick: () => { setLang(lang === 'en' ? 'ar' : 'en'); render(); } }, t().other));
}

function plainCard(title, hint, action) {
  document.body.className = 'still';
  const card = h('div', { class: 'tag' }, logo(), h('h1', { class: 'head small' }, title), h('p', { class: 'body' }, hint), action, shopLinks());
  app.replaceChildren(bar(false), h('section', { class: 'arrive cloth' }, edge(card, 14, 16)));
}

// ---- building the scenes
function arrival() {
  const name = h('p', { class: 'head name', dir: 'auto' }, gift.to);
  const card = edge(h('div', { class: 'tag' }, bow(), logo(), h('h1', { class: 'head' }, t().gift), ornament(), h('p', { class: 'body' }, t().to), name,
    h('button', { type: 'button', class: 'button', onclick: receive }, t().receive)), 14, 16);
  return h('section', { class: 'arrive cloth' }, card);
}

function envelope() {
  const words = t(), when = dateParts(gift.date);
  const before = h('div', { class: 'flap before' }, h('p', { class: 'body' }, words.to), h('p', { class: 'name', dir: 'auto' }, gift.to));
  const after = h('div', { class: 'flap after off' }, when
    ? [h('p', { class: 'body greet' }, words.greeting[gift.occasion]), h('p', { class: 'when', dir: lang === 'en' ? 'ltr' : 'rtl' }, h('span', {}, words.occasion[gift.occasion]), h('b', {}, when.day), h('span', {}, when.month))]
    : h('p', { class: 'when plain', style: 'padding-top:calc(16 * var(--u))' }, words.greeting[gift.occasion]));
  return h('div', { class: `envelope ${gift.envelope}` },
    picture(`/art/${gift.envelope}-front.webp`, 'paper front', '', 1320, 1040), after,
    picture(`/art/${gift.envelope}.webp`, 'paper closed', '', 1320, 1040),
    // the flap as it looks while closed: it turns on its top edge and takes the seal and the name with it
    h('div', { class: 'lid' }, picture(`/art/${gift.envelope}-lid.webp`, 'paper', '', 1320, 1040), picture(sealUrl(gift.to), 'wax', '', 176, 176), before),
    h('p', { class: 'low body' }, `${words.from} `, h('bdi', {}, gift.from)),
    h('button', { type: 'button', class: 'press', 'aria-label': words.openSeal, onclick: open }));
}

/** What an open envelope shows behind the letter: its lining and the raised flap. */
const lining = () => h('div', { class: 'lining', 'aria-hidden': 'true' }, picture(`/art/${gift.envelope}-in.webp`, 'paper', '', 1320, 1040), picture(`/art/${gift.envelope}-flap.webp`, 'raised', '', 1320, 720));

function letter() {
  const words = t();
  return edge(h('article', { class: 'letter' }, bow(), h('h1', { class: 'head' }, `${words.to} `, h('bdi', {}, gift.to)),
    h('p', { class: `body words${gift.message.length > 420 ? ' long' : ''}`, dir: 'auto' }, gift.message), ornament(),
    h('p', { class: 'body sign' }, words.sign[gift.occasion]), h('p', { class: 'head by', dir: 'auto' }, gift.from)), 14, 16);
}

/** The small card that leaves the envelope first. It carries the name and nothing else. */
function nameCard() {
  return edge(h('div', { class: 'namecard', 'aria-hidden': 'true' }, h('p', { class: 'body' }, t().to), h('p', { class: 'head name', dir: 'auto' }, gift.to), ornament()), 12, 13);
}

function qr(url) {
  const { modules: { data, size } } = QRCode.create(url, { errorCorrectionLevel: 'H' }), c = (size - 1) / 2; let d = '';
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (data[y * size + x] && !(Math.abs(x - c) <= 3 && Math.abs(y - c) <= 3)) d += `M${x} ${y}h1v1h-1z`;
  const box = document.createElement('span');
  box.innerHTML = `<svg viewBox="-2 -2 ${size + 4} ${size + 4}" aria-hidden="true" shape-rendering="crispEdges"><path d="${d}" fill="#542408"/><path shape-rendering="auto" transform="translate(${c + .5} ${c + .6}) scale(.27)" d="M0 9C-14 0-10-9-5-9-2-9 0-7 0-5 0-7 2-9 5-9 10-9 14 0 0 9z" fill="#B8460C"/></svg>`;
  return box.firstChild;
}

function keepsakes() {
  const words = t(), status = h('p', { role: 'status' });
  const photos = gift.photos?.length > 0 && [h('h2', { class: 'head' }, words.moments), h('div', { class: 'photos' }, gift.photos.map((p, i) =>
    edge(h('figure', { class: 'photo' }, h('img', { src: p.url || `/media/${p.id}`, alt: p.caption || `${words.photo} ${i + 1}`, loading: 'lazy' }), h('figcaption', { dir: 'auto' }, p.caption || '')), 11, 5.5, { edge: '#FFF8E6', fill: '#FFF8E6' })))];
  const song = gift.youtube && edge(h('section', { class: 'song' }, h('h2', { class: 'head', style: 'color:var(--orange)' }, words.song),
    h('a', { href: gift.youtube, target: '_blank', rel: 'noopener', 'aria-label': words.songOpen }, qr(gift.youtube)), h('p', { class: 'body' }, words.songHint)), 14, 16);
  const keep = async (event) => {
    const button = event.currentTarget; button.disabled = true; status.textContent = words.keeping;
    try {
      const { letterImage, saveImage } = await import('./letter-image.js');
      await saveImage(await letterImage(gift, document.documentElement.dir), 'asmao-gifts.jpg'); status.textContent = '';
    } catch (error) { console.error(error); status.textContent = words.keepFail; }
    button.disabled = false;
  };
  return h('section', { class: 'more cloth-dark' }, photos, song,
    h('div', { class: 'actions' }, h('button', { type: 'button', class: 'button light', onclick: again }, words.again), h('button', { type: 'button', class: 'button line', onclick: keep }, words.keep), status),
    shopLinks(),
    h('p', { class: 'foot' }, 'ASMAO GIFTS'));
}

let el = {};
function render() {
  document.title = gift ? `${t().gift} · ASMAO GIFTS` : 'ASMAO GIFTS';
  if (!gift) return home();
  dropConfetti(); run++;
  const words = t();
  el = { letter: letter(), envelope: envelope(), lining: lining(), name: nameCard() };
  el.pocket = h('div', { class: 'pocket' }, el.letter, el.name);
  el.stack = h('div', { class: 'stack' }, el.lining, el.pocket, el.envelope);
  el.stage = h('div', { class: 'stage' }, el.stack,
    edge(h('aside', { class: 'aside' }, logo(), h('p', { class: 'head' }, words.gift), ornament(), h('p', { class: 'body' }, words.touch)), 16, 18), keepsakes());
  el.window = h('div', { class: 'window cloth' }, el.stage,
    edge(h('div', { class: 'note top' }, h('p', { class: 'head' }, words.message)), 12, 11), edge(h('div', { class: 'note low' }, h('p', { class: 'body' }, words.touch)), 12, 9));
  el.arrive = arrival();
  app.replaceChildren(el.window, el.arrive, bar());
  for (const line of app.querySelectorAll('.name, .letter h1, .by, .low')) fit(line);
  if (stageName === 'read') { document.body.className = 'opened'; showAfter(); el.arrive.remove(); el.name.remove(); }
  else { document.body.className = 'still'; pose(); if (stageName === 'sealed') { el.arrive.remove(); el.envelope.classList.add('sealed-breath'); } else { el.window.inert = true; stageName = 'arrive'; } setTimeout(makeConfetti, 900); }
}
const showAfter = () => { el.stack.classList.add('unsealed'); el.envelope.querySelector('.after').classList.remove('off'); };

// ---- choreography
const viewHeight = () => el.window.clientHeight;
const envelopeTop = () => el.stack.offsetTop + el.envelope.offsetTop;
const camera = (y) => `translateY(${y.toFixed(1)}px)`;
/** Resting pose: the letter is hidden inside and the envelope sits in the middle of the screen. */
function pose() {
  el.hidden = el.letter.offsetHeight + 70 * unit(); el.letter.classList.add('blank');
  el.name.style.transform = camera(el.name.offsetHeight + 40 * unit());
  el.letter.style.transform = camera(el.hidden);
  el.centre = viewHeight() / 2 - (envelopeTop() + el.envelope.offsetHeight / 2);
  el.stage.style.transform = camera(el.centre);
  const aside = el.stage.querySelector('.aside'); aside.style.transform = camera(-el.centre);
}

async function receive() {
  if (stageName !== 'arrive') return;
  stageName = 'sealed'; unlockSound(); sound('ribbon');
  el.arrive.classList.add('gone'); el.window.inert = false; el.envelope.classList.add('sealed-breath');
  const mine = run;
  await wait(calm ? 50 : 1100);
  if (mine !== run) return;
  el.arrive.remove(); el.envelope.querySelector('.press').focus({ preventScroll: true });
}

/** Prepared while the first card is on screen, so nothing is left to compute when the seal is touched. */
function makeConfetti() { if (!calm) confettiReady = buildConfetti(++build); }
async function buildConfetti(mine) {
  try {
    const { createConfetti } = await import('./confetti.js');
    if (mine !== build) return;
    const u = unit(), W = el.window.clientWidth / u, view = viewHeight(), above = Math.min(420, 260 + 120 * u);
    // Coordinates follow the page at the moment of the burst, so settled paper scrolls away with it.
    const top = envelopeTop() - view * .6 - above, H = (view + above) / u, x = (el.stack.offsetLeft + shift()) / u, mouth = (envelopeTop() - top) / u;
    const canvas = h('canvas', { class: 'confetti', 'aria-hidden': 'true', style: `top:${top}px;width:${el.window.clientWidth}px;height:${view + above}px` });
    el.stage.append(canvas);
    const letterTop = (el.stack.offsetTop - top) / u, wide = W > 700;
    const zones = [[x + 26, letterTop + 12, x + 318, mouth], [x + 26, mouth, x + 318, mouth + 60], [x + 74, mouth + 60, x + 270, mouth + 130], [x + 84, mouth + 130, x + 260, mouth + 250]];
    if (wide) { const a = el.stage.querySelector('.aside'); const ax = a.offsetLeft / u, ay = (a.offsetTop - top) / u; zones.push([ax + 14, ay + 14, ax + a.offsetWidth / u - 14, ay + a.offsetHeight / u - 14]); }
    const made = await createConfetti(canvas, { width: W, height: H, mouth, env: [x, mouth, 344, 246], from: [x + 49, x + 295], clear: zones,
      count: wide ? 460 : 340, pixelRatio: Math.min(window.devicePixelRatio || 1, wide ? 1.5 : 2) * u, seed: 1 + Math.floor(Math.random() * 1e6) });
    if (mine === build) confetti = made; else { made.dispose(); canvas.remove(); }
  } catch (error) { console.warn('confetti', error); document.querySelector('canvas.confetti')?.remove(); }
}
const shift = () => new DOMMatrix(getComputedStyle(el.stack).transform).m41;
function dropConfetti() { build++; confetti?.dispose(); confetti = null; document.querySelector('canvas.confetti')?.remove(); }

/** The flap lifts on its top edge, passes the upright position and settles open above the envelope. */
async function openFlap(gone) {
  const lid = el.envelope.querySelector('.lid'), raised = el.lining.querySelector('.raised'), closed = el.envelope.querySelector('.closed');
  await Promise.race([Promise.all([...el.stack.querySelectorAll('.paper, .raised')].map((i) => i.decode())), wait(2500)]).catch(() => {});
  if (gone()) return;
  if (calm) return showAfter();
  const turn = (node, from, to, dim, duration, easing) => node.animate([
    { transform: `perspective(${1250 * unit()}px) rotateX(${from}deg)`, filter: `brightness(${dim[0]})` },
    { transform: `perspective(${1250 * unit()}px) rotateX(${to}deg)`, filter: `brightness(${dim[1]})` }], { duration, easing, fill: 'both' });
  el.stack.classList.add('lifting');
  closed.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 650, easing: 'ease-out', fill: 'forwards' });
  await turn(lid, 0, 90, [1, .78], 950, 'cubic-bezier(.55,.05,.85,.6)').finished; if (gone()) return;
  lid.style.visibility = 'hidden'; raised.style.visibility = 'visible';
  const up = turn(raised, -90, 0, [.62, 1], 1150, 'cubic-bezier(.15,.5,.3,1)');
  await up.finished; if (gone()) return;
  showAfter(); up.cancel(); raised.style.visibility = '';
}

const RISE = 'cubic-bezier(.4,.05,.3,1)';
async function open() {
  if (stageName !== 'sealed') return;
  stageName = 'opening';
  const mine = run, gone = () => mine !== run, u = unit(), view = viewHeight();
  const glide = (node, to, duration, easing) => { const a = node.animate([{ transform: getComputedStyle(node).transform }, { transform: to }], { duration: calm ? 10 : duration, easing, fill: 'forwards' }); return a.finished.then(() => { node.style.transform = to; a.cancel(); }).catch(() => {}); };
  el.envelope.classList.remove('sealed-breath'); document.body.classList.add('opened');
  startMusic(); sound('seal');
  el.envelope.querySelector('.wax').animate([{ transform: 'scale(1)' }, { transform: 'scale(.955)' }, { transform: 'scale(1)' }], { duration: 340, easing: 'ease-out' });
  if (!preview && giftId) fetch(`/api/gifts/${giftId}/opened`, { method: 'POST', keepalive: true }).catch(() => {});

  // The envelope lowers a little and its flap opens. Then a small card rises out of it, slowly, with the name alone.
  const burstView = view * .6 - envelopeTop();
  glide(el.stage, camera(burstView), 1500, 'cubic-bezier(.45,.05,.3,1)'); keepAside(-burstView, 1500);
  await wait(calm ? 0 : 380); if (gone()) return;
  sound('paper'); await openFlap(gone); if (gone()) return;
  sound('paper');
  const rising = glide(el.name, camera(0), 3400, 'cubic-bezier(.35,.08,.3,1)');
  await wait(calm ? 0 : 800); await Promise.race([confettiReady, wait(1500)]); if (gone()) return;
  confetti?.play(); if (confetti) sound('burst');
  await rising; await wait(1300); if (gone()) return;

  // The name comes closer and dissolves, and the letter follows.
  el.name.animate([{ opacity: 1 }, { opacity: 0 }], { duration: calm ? 10 : 1000, easing: 'ease-in', fill: 'forwards' });
  glide(el.name, `translateY(${(-70 * u).toFixed(1)}px) scale(1.2)`, 1050, 'cubic-bezier(.5,0,.6,1)').then(() => el.name.remove());
  await wait(calm ? 0 : 650); if (gone()) return;
  sound('paper'); el.letter.style.transform = camera(el.letter.offsetHeight + 66 * u);

  // The view travels up with the letter; its words appear once it is nearly in place.
  const travel = 4200 + Math.min(2000, el.letter.offsetHeight * 1.2);
  setTimeout(() => el.letter.classList.remove('blank'), calm ? 0 : travel * .55);
  glide(el.letter, 'none', travel, RISE);
  keepAside(0, travel);
  await glide(el.stage, 'none', travel, RISE); if (gone()) return;
  el.stage.style.transform = ''; el.letter.style.transform = '';
  stageName = 'read'; document.body.classList.remove('still');
  const heading = el.letter.querySelector('h1'); heading.tabIndex = -1; heading.style.outline = 'none'; heading.focus({ preventScroll: true });

  function keepAside(y, duration) { const a = el.stage.querySelector('.aside'); if (a.offsetWidth) glide(a, camera(y), duration, duration > 3000 ? RISE : 'cubic-bezier(.45,.05,.3,1)'); }
}

function again() { scrollTo({ top: 0, behavior: 'instant' }); stageName = 'arrive'; stopMusic(); render(); }

let resizeTimer, lastWidth = innerWidth;
addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (!gift || stageName === 'opening' || (stageName === 'read' && innerWidth === lastWidth)) return; // phones resize when their toolbar hides
    lastWidth = innerWidth;
    if (stageName === 'read') return render();
    dropConfetti(); pose(); makeConfetti();
  }, 200);
});

function home() { plainCard(t().home, t().homeHint); }
async function start() {
  setLang(lang);
  if (preview) { try { gift = JSON.parse(sessionStorage.getItem('asmao-preview')); } catch { /* handled below */ } if (!gift) return home(); }
  else if (!giftId) return location.pathname === '/' ? home() : plainCard(t().missing, t().missingHint);
  else {
    try {
      const reply = await fetch(`/api/gifts/${giftId}`);
      if (reply.status === 404) return plainCard(t().missing, t().missingHint);
      if (!reply.ok) throw new Error(String(reply.status));
      gift = await reply.json();
    } catch { return plainCard(t().failed, t().failedHint, h('button', { type: 'button', class: 'button', onclick: () => location.reload() }, t().retry)); }
  }
  prepareMusic(gift.music === 'none' ? null : BUILTIN_MUSIC.includes(gift.music) ? `/music/${gift.music}.mp3` : `/media/${gift.music}`);
  for (const src of [...['', '-front', '-lid', '-in', '-flap'].map((part) => `/art/${gift.envelope}${part}.webp`), sealUrl(gift.to)]) new Image().src = src;
  await Promise.race([Promise.all(['600 40px "El Messiri"', '500 20px "Mirza"'].map((f) => document.fonts.load(f, 'هديةA'))), wait(2500)]).catch(() => {});
  render();
}
start();
