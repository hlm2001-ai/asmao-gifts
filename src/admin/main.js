import '../styles/admin.css';
import { BUILTIN_MUSIC, DEFAULT_MUSIC, ENVELOPES, LIMITS, OCCASIONS, cleanYouTube, sealLetter, sealUrl } from '../shared/options.js';
import { fit, h, icon } from '../client/dom.js';
import { lang, setLang, t as words } from '../client/i18n.js';
import { maker } from '../client/maker.js';
import { scallop } from '../client/scallop.js';
import { ApiError, api, shrinkPhoto, upload } from './api.js';
import { READY } from './messages.js';
import { TEXT } from './strings.js';

const app = document.getElementById('app');
const s = () => TEXT[lang];
const say = (error) => { if (!(error instanceof ApiError)) console.error(error); return s().errors[error.code] || s().errors.other; };
const linkOf = (id) => `${location.origin}/g/${id}`;
const button = (label, cls, onclick, props = {}) => h('button', { type: 'button', class: cls, onclick, ...props }, label);
const day = (time) => new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'ar-OM-u-nu-latn-ca-gregory', { day: 'numeric', month: 'long', ...(new Date(time).getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) }).format(new Date(time));
const logo = () => h('img', { src: '/art/logo.webp', alt: 'ASMAO GIFTS', width: '872', height: '929' });

// ---- small shared pieces
let toastTimer;
function toast(text) {
  document.querySelector('.toast')?.remove(); clearTimeout(toastTimer);
  const el = h('div', { class: 'toast', role: 'status' }, text); (document.querySelector('dialog[open]') || document.body).append(el);
  toastTimer = setTimeout(() => el.remove(), 3200);
}
function dialog(title, content, { wide } = {}) {
  const box = h('dialog', { class: wide ? 'wide' : '', 'aria-label': title }, h('h2', {}, title), content);
  box.addEventListener('close', () => box.remove());
  box.addEventListener('click', (e) => { if (e.target === box && !box.dataset.busy) box.close(); });
  box.addEventListener('cancel', (e) => { if (box.dataset.busy) e.preventDefault(); });
  document.body.append(box); box.showModal(); return box;
}
function confirmDelete(title, hint, run) {
  const problem = h('p', { class: 'problem', role: 'alert' });
  const yes = button(s().remove, 'primary', async () => { yes.disabled = true; problem.textContent = ''; try { await run(); box.close(); } catch (e) { problem.textContent = say(e); yes.disabled = false; } });
  const box = dialog(title, [h('p', {}, hint), problem, h('div', { class: 'row' }, yes, button(s().cancel, 'outline', () => box.close()))]);
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text); } catch {
    const area = h('textarea', { class: 'sr' }); area.value = text; (document.querySelector('dialog[open]') || document.body).append(area); area.select(); document.execCommand('copy'); area.remove();
  }
  toast(s().copied);
}
const whatsapp = (gift) => `https://wa.me/?text=${encodeURIComponent(s().shareText(gift, linkOf(gift.id)))}`;
const PLAY = '<path d="M8 5.5v13L18.5 12z"/>', STOP = '<rect x="7" y="7" width="10" height="10" rx="1.5"/>';
const speaker = new Audio(); let playing = null;
function silence() { speaker.pause(); playing?.(); playing = null; }
speaker.addEventListener('ended', silence);
function playButton(source) {
  const el = button('', 'round', () => {
    if (el.dataset.on) return silence();
    silence(); const src = source(); if (!src) return;
    speaker.src = src; speaker.play().catch(() => { silence(); toast(s().errors.other); }); el.dataset.on = '1'; paint(); playing = () => { delete el.dataset.on; paint(); };
  });
  const paint = () => { el.replaceChildren(icon(el.dataset.on ? STOP : PLAY, 22, true)); el.setAttribute('aria-label', el.dataset.on ? s().stop : s().play); };
  paint(); return el;
}
const trackName = (id) => `${s().track} ${id.slice(-2)}`;
const musicUrl = (id) => (id === 'none' ? null : BUILTIN_MUSIC.includes(id) ? `/music/${id}.mp3` : `/media/${id}`);

// ---- signing in
function signIn(note = '') {
  refresh = null; silence(); document.title = `${s().panel} · ASMAO GIFTS`; document.querySelectorAll('dialog').forEach((d) => d.close());
  const input = h('input', { id: 'password', type: 'password', autocomplete: 'current-password', required: true, dir: 'ltr' }), problem = h('p', { class: 'problem', role: 'alert' }, note);
  const peek = button(s().show, 'link', () => { const on = input.type === 'password'; input.type = on ? 'text' : 'password'; peek.textContent = on ? s().hide : s().show; });
  const go = h('button', { type: 'submit', class: 'primary' }, s().signIn);
  const form = h('form', { onsubmit: async (e) => {
    e.preventDefault(); go.disabled = true; problem.textContent = '';
    try { await api('POST', 'login', { password: input.value }); await route(); } catch (error) { problem.textContent = say(error); go.disabled = false; input.select(); }
  } }, h('img', { class: 'bow', src: '/art/bow.webp', alt: '', width: '800', height: '800' }), logo(), h('h1', {}, s().panel),
  h('div', { class: 'label' }, h('label', { for: 'password' }, s().password), peek), input, problem, go, button(s().other, 'link centre', () => { switchLang(); signIn(); }), maker());
  app.className = 'door cloth'; app.replaceChildren(scallop(form, { bump: 14, inset: 16 })); input.focus();
}
function switchLang() { setLang(lang === 'en' ? 'ar' : 'en'); }

// ---- frame
function frame(active, title, content, tools) {
  if (active !== 'gifts' || title !== s().gifts) refresh = null;
  silence(); document.title = `${title} · ASMAO GIFTS`;
  const nav = (key, label, href) => h('a', { href, ...(active === key ? { 'aria-current': 'page' } : {}) }, label);
  const badge = scallop(h('a', { class: 'badge', href: '#/gifts' }, logo()), { bump: 10, inset: 5, edge: '#FFF8E6', fill: '#FFF8E6' });
  app.className = 'shop';
  app.replaceChildren(
    h('header', { class: 'side cloth-dark' }, badge, h('nav', {}, nav('gifts', s().gifts, '#/gifts'), nav('new', s().create, '#/new'), nav('sounds', s().sounds, '#/sounds')),
      h('div', { class: 'ends' }, button(s().other, 'plain', () => { switchLang(); route(); }), button(s().signOut, 'plain', async () => { try { await api('POST', 'logout'); } catch (e) { return toast(say(e)); } sessionStorage.removeItem('asmao-draft'); signIn(); }))),
    h('main', {}, h('div', { class: 'top' }, h('h1', { tabindex: '-1' }, title), tools), content, maker()));
  scrollTo(0, 0);
}
const empty = (title, hint, action) => h('div', { class: 'empty' }, h('h2', {}, title), h('p', {}, hint), action);

// ---- gifts
let refresh = null; // set only while the list of gifts is on screen
async function giftsPage() {
  let gifts = await api('GET', 'gifts'), edits = 0; const place = h('div', { class: 'gifts' });
  const search = h('input', { type: 'search', placeholder: s().search, 'aria-label': s().search, oninput: () => draw() });
  const norm = (v) => v.normalize('NFKD').replace(/[\u0300-\u036f\u064b-\u0655\u0670\u0640]/g, '').replace(/ى/g, 'ي').replace(/ة/g, 'ه').toLowerCase();
  const draw = () => {
    if (!gifts.length) return place.replaceChildren(empty(s().emptyGifts, s().emptyGiftsHint, h('a', { class: 'primary', href: '#/new' }, s().create)));
    const q = norm(search.value.trim()), list = gifts.filter((g) => norm(`${g.to} ${g.from}`).includes(q));
    if (!list.length) return place.replaceChildren(h('p', { class: 'quiet' }, s().noMatch));
    place.replaceChildren(h('table', {}, h('thead', {}, h('tr', {}, [s().to, s().from, s().occasion, s().created, s().status, s().actions].map((x) => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, list.map((g) => h('tr', {}, h('td', { class: 'who' }, h('bdi', {}, g.to)), h('td', { 'data-label': s().from }, h('bdi', {}, g.from)), h('td', {}, words().occasion[g.occasion]), h('td', {}, day(g.created)),
        h('td', { class: 'state' }, h('span', { class: `pill${g.openedAt ? '' : ' wait'}` }, g.openedAt ? s().opened : s().unopened)),
        h('td', { class: 'acts' }, h('a', { href: whatsapp(g), target: '_blank', rel: 'noopener' }, s().whatsapp), button(s().copy, '', () => copy(linkOf(g.id))), h('a', { href: linkOf(g.id), target: '_blank' }, s().view), h('a', { href: `#/edit/${g.id}` }, s().editShort),
          button(s().remove, 'danger', () => confirmDelete(s().deleteGift(g.to), s().deleteGiftHint, async () => { await api('DELETE', `gifts/${g.id}`); edits++; gifts = gifts.filter((x) => x.id !== g.id); draw(); }))))))));
  };
  draw();
  const update = async () => {
    const before = edits, fresh = await api('GET', 'gifts');
    if (refresh !== update || edits !== before || document.querySelector('dialog[open]') || JSON.stringify(fresh) === JSON.stringify(gifts)) return;
    gifts = fresh; draw();
  };
  return () => { refresh = update; frame('gifts', s().gifts, place, [search, h('a', { class: 'primary', href: '#/new' }, s().create)]); };
}

// ---- sounds
function soundDialog(after) {
  const name = h('input', { id: 'sound-name', maxlength: String(LIMITS.sound) }), file = h('input', { id: 'sound-file', type: 'file', class: 'sr', accept: 'audio/*,.mp3,.m4a,.wav,.aac' });
  const label = h('label', { for: 'sound-file', class: 'drop' }, s().chooseFile), problem = h('p', { class: 'problem', role: 'alert' }), state = h('p', { class: 'quiet', role: 'status' });
  file.addEventListener('change', () => { const f = file.files[0]; if (!f) return; label.textContent = f.name; if (!name.value.trim()) name.value = f.name.replace(/\.[^.]+$/, '').slice(0, LIMITS.sound); });
  const go = h('button', { type: 'submit', class: 'primary' }, s().add);
  const box = dialog(s().addSound, h('form', { novalidate: true, onsubmit: async (e) => {
    e.preventDefault(); problem.textContent = '';
    try {
      const f = file.files[0]; if (!f) throw new ApiError('missing_file'); if (!name.value.trim()) throw new ApiError('missing_name'); if (f.size > LIMITS.audioBytes) throw new ApiError('too_large');
      go.disabled = true; box.dataset.busy = '1'; state.textContent = s().uploading(0);
      const made = await upload('sounds', f, { 'x-name': encodeURIComponent(name.value.trim()), 'content-type': 'application/octet-stream' }, (p) => { state.textContent = s().uploading(p); });
      delete box.dataset.busy; box.close(); after(made);
    } catch (error) { problem.textContent = say(error); state.textContent = ''; go.disabled = false; delete box.dataset.busy; }
  } }, h('span', { class: 'label' }, s().file), file, label, h('label', { class: 'label', for: 'sound-name' }, s().soundName), name, state, problem, h('div', { class: 'row' }, go, button(s().cancel, 'outline', () => { if (!box.dataset.busy) box.close(); }))));
}
function renameDialog(sound, after) {
  const name = h('input', { id: 'sound-name', maxlength: String(LIMITS.sound), value: sound.name }), problem = h('p', { class: 'problem', role: 'alert' });
  const box = dialog(s().rename, h('form', { novalidate: true, onsubmit: async (e) => { e.preventDefault(); try { await api('PATCH', `sounds/${sound.id}`, { name: name.value }); sound.name = name.value.trim(); box.close(); after(); } catch (error) { problem.textContent = say(error); } } },
    h('label', { class: 'label', for: 'sound-name' }, s().soundName), name, problem, h('div', { class: 'row' }, h('button', { type: 'submit', class: 'primary' }, s().saveEdit), button(s().cancel, 'outline', () => box.close()))));
}
async function soundsPage() {
  const sounds = await api('GET', 'sounds'), mine = h('div', {});
  const row = (label, source, detail, tools) => h('li', {}, playButton(source), h('div', {}, h('strong', {}, h('bdi', {}, label)), detail && h('span', { class: 'quiet' }, detail)), h('div', { class: 'acts' }, tools));
  const draw = () => {
    silence();
    mine.replaceChildren(sounds.length ? h('ul', { class: 'sounds' }, sounds.map((x) => row(x.name, () => `/media/${x.id}`, `${s().used(x.used)} · ${(x.size / 1048576).toFixed(1)} MB`, [button(s().rename, '', () => renameDialog(x, draw)),
      button(s().remove, 'danger', () => confirmDelete(s().deleteSound(x.name), x.used ? s().deleteSoundUsed(x.used) : s().deleteSoundHint, async () => { await api('DELETE', `sounds/${x.id}`); sounds.splice(sounds.indexOf(x), 1); draw(); }))])))
      : empty(s().emptySounds, s().emptySoundsHint));
  };
  draw();
  return () => frame('sounds', s().sounds, h('div', { class: 'narrow' }, h('p', { class: 'quiet' }, s().soundsHint), h('h2', {}, s().mySounds), mine, h('h2', {}, s().builtin), h('ul', { class: 'sounds' }, BUILTIN_MUSIC.map((m) => row(trackName(m), () => `/music/${m}.mp3`)))),
    button(s().addSound, 'primary', () => soundDialog((made) => { sounds.unshift({ ...made, used: 0 }); draw(); })));
}

// ---- creating and editing
const DRAFT = 'asmao-draft';
const blank = () => ({ to: '', from: '', occasion: 'birthday', date: '', message: '', envelope: 'orange', music: DEFAULT_MUSIC, youtube: '', photos: [] });
const readDraft = () => { try { return { ...blank(), ...JSON.parse(sessionStorage.getItem(DRAFT)) }; } catch { return blank(); } };

async function giftPage(id) {
  const [sounds, gift] = await Promise.all([api('GET', 'sounds'), id ? api('GET', `gifts/${id}`) : readDraft()]);
  gift.date ||= ''; gift.youtube ||= '';
  if (gift.music !== 'none' && !BUILTIN_MUSIC.includes(gift.music) && !sounds.some((x) => x.id === gift.music)) gift.music = DEFAULT_MUSIC;
  const remember = () => { if (!id) sessionStorage.setItem(DRAFT, JSON.stringify(gift)); paint(); };
  const field = (key, label, control, extra) => { control.id = `f-${key}`; return h('div', { class: `field ${key}` }, h('div', { class: 'label' }, h('label', { for: control.id }, label), extra), control); };
  const bind = (key, control) => { control.value = gift[key]; control.addEventListener('input', () => { gift[key] = control.value; control.removeAttribute('aria-invalid'); remember(); }); return control; };
  const inputs = {
    to: bind('to', h('input', { maxlength: String(LIMITS.name), autocomplete: 'off', dir: 'auto' })), from: bind('from', h('input', { maxlength: String(LIMITS.name), autocomplete: 'off', dir: 'auto' })),
    message: bind('message', h('textarea', { maxlength: String(LIMITS.message), rows: '6', dir: 'auto' })), date: bind('date', h('input', { type: 'date' })),
    youtube: bind('youtube', h('input', { type: 'url', inputmode: 'url', dir: 'ltr', placeholder: 'https://', autocomplete: 'off' })),
  };
  const choices = (key, options, cls, face) => h('div', { class: cls, role: 'radiogroup', 'aria-labelledby': `g-${key}` }, options.map((o) => {
    const input = h('input', { type: 'radio', name: key, value: o, class: 'sr' }); input.checked = gift[key] === o; input.addEventListener('change', () => { gift[key] = o; remember(); }); return h('label', {}, input, face(o));
  }));

  const count = h('span', { class: 'quiet' });
  const ready = () => {
    const box = dialog(`${s().readyTitle} · ${words().occasion[gift.occasion]}`, h('div', { class: 'ready' }, READY[lang][gift.occasion].map((m) => button(m, 'pick', () => { gift.message = inputs.message.value = m; inputs.message.removeAttribute('aria-invalid'); remember(); box.close(); }))), { wide: true });
    box.append(h('div', { class: 'row' }, button(s().cancel, 'outline', () => box.close())));
  };
  const select = h('select', { onchange: () => { gift.music = select.value; silence(); remember(); } });
  const fillMusic = () => {
    select.replaceChildren(h('optgroup', { label: s().builtin }, BUILTIN_MUSIC.map((m) => h('option', { value: m }, trackName(m)))), sounds.length ? h('optgroup', { label: s().mySounds }, sounds.map((x) => h('option', { value: x.id }, x.name))) : '', h('option', { value: 'none' }, s().none));
    select.value = gift.music;
  };
  fillMusic();
  const music = h('div', { class: 'field music' }, h('div', { class: 'label' }, h('label', { for: 'f-music' }, s().music)),
    h('div', { class: 'pair' }, select, playButton(() => musicUrl(gift.music))),
    button(`+ ${s().addOwn}`, 'drop', () => soundDialog((made) => { sounds.unshift({ ...made, used: 0 }); gift.music = made.id; fillMusic(); remember(); })));
  select.id = 'f-music';

  // photos
  const problem = h('p', { class: 'problem', role: 'alert' }), list = h('div', { class: 'thumbs' }); let busy = 0;
  const picker = h('input', { id: 'f-photos', type: 'file', class: 'sr', accept: 'image/*', multiple: true }), drop = h('label', { for: 'f-photos', class: 'drop' }, s().addPhotos);
  picker.addEventListener('change', async () => {
    const files = [...picker.files]; picker.value = ''; problem.textContent = '';
    for (const file of files) {
      if (gift.photos.length >= LIMITS.photos) { problem.textContent = s().errors.too_many_photos; break; }
      busy++; drop.textContent = s().uploading(0);
      try { const made = await upload('photos', await shrinkPhoto(file), { 'content-type': 'image/jpeg' }, (p) => { drop.textContent = s().uploading(p); }); gift.photos.push({ id: made.id, caption: '' }); drawPhotos(); remember(); } catch (e) { if (e.code === 'signed_out') return signIn(say(e)); problem.textContent = say(e); }
      busy--;
    }
    drop.textContent = s().addPhotos;
  });
  const drawPhotos = () => list.replaceChildren(...gift.photos.map((p) => h('div', {}, h('img', { src: `/media/${p.id}`, alt: '' }), h('input', { value: p.caption, maxlength: String(LIMITS.caption), placeholder: s().caption, 'aria-label': s().caption, dir: 'auto', oninput: (e) => { p.caption = e.target.value; remember(); } }), button(s().remove, 'link danger', () => { gift.photos.splice(gift.photos.indexOf(p), 1); drawPhotos(); remember(); }))));
  drawPhotos();

  // small live picture of the envelope
  const face = h('img', { class: 'paper', alt: '' }), wax = h('img', { class: 'wax', alt: '' }), name = h('p', {}), letter = h('b', {});
  const live = h('aside', { class: 'live' }, h('p', {}, s().live), h('div', { class: 'phone cloth' }, h('div', { class: 'mini' }, face, wax, name)), h('p', { class: 'quiet' }, `${s().seal} `, letter));
  let shown = '';
  const paint = () => {
    count.textContent = `${gift.message.length} / ${LIMITS.message}`;
    const key = `${gift.envelope}|${gift.to}`; if (key === shown) return; shown = key;
    face.src = `/art/${gift.envelope}.webp`; wax.src = sealUrl(gift.to); name.textContent = gift.to || s().name; name.className = gift.envelope; letter.textContent = sealLetter(gift.to); if (name.isConnected) fit(name);
  };

  const check = () => {
    const bad = !gift.to.trim() ? 'to' : !gift.from.trim() ? 'from' : !gift.message.trim() ? 'message' : gift.youtube.trim() && !cleanYouTube(gift.youtube) ? 'youtube' : null;
    if (!bad) return true;
    problem.textContent = s().errors[bad === 'youtube' ? 'bad_youtube' : `missing_${bad}`]; inputs[bad].setAttribute('aria-invalid', 'true'); inputs[bad].focus(); return false;
  };
  const save = h('button', { type: 'submit', class: 'primary' }, id ? s().saveEdit : s().save);
  const form = h('form', { class: 'gift', novalidate: true, onsubmit: async (e) => {
    e.preventDefault(); problem.textContent = ''; if (busy || !check()) return;
    save.disabled = true; save.textContent = s().saving;
    try {
      const made = await api(id ? 'PUT' : 'POST', id ? `gifts/${id}` : 'gifts', { ...gift, date: gift.date || null, youtube: gift.youtube || null });
      if (!id) sessionStorage.removeItem(DRAFT);
      finished(made, Boolean(id));
    } catch (error) { if (error.code === 'signed_out') return signIn(say(error)); problem.textContent = say(error); }
    save.disabled = false; save.textContent = id ? s().saveEdit : s().save;
  } },
  h('div', { class: 'two' }, field('to', s().to, inputs.to), field('from', s().from, inputs.from)),
  h('div', { class: 'field' }, h('div', { class: 'label', id: 'g-occasion' }, s().occasion), choices('occasion', OCCASIONS, 'chips', (o) => h('span', {}, words().occasion[o]))),
  field('message', s().message, inputs.message, button(s().ready, 'link', ready)), count,
  h('div', { class: 'field' }, h('div', { class: 'label', id: 'g-envelope' }, s().envelope), choices('envelope', ENVELOPES, 'colours', (o) => h('span', {}, h('i', { class: 'cloth-dark' }, h('img', { src: `/art/${o}.webp`, alt: '' }), h('img', { class: 'wax', src: '/seal/2665.webp', alt: '' })), s()[o]))),
  h('div', { class: 'two' }, music, field('date', s().date, inputs.date)),
  h('div', { class: 'two' }, field('youtube', s().youtube, inputs.youtube), h('div', { class: 'field' }, h('div', { class: 'label' }, s().photos), picker, drop)), list, problem,
  h('div', { class: 'row end' }, save, button(s().preview, 'outline', () => { problem.textContent = ''; if (check()) openPreview({ ...gift, youtube: cleanYouTube(gift.youtube) }); })));
  return () => { frame(id ? 'gifts' : 'new', id ? s().edit : s().create, h('div', { class: 'maker' }, form, live)); paint(); document.fonts.ready.then(() => fit(name)); };
}
function openPreview(gift) {
  silence(); sessionStorage.setItem('asmao-preview', JSON.stringify(gift));
  const view = h('iframe', { src: '/preview', title: s().preview, allow: 'autoplay' });
  const box = h('dialog', { class: 'full', 'aria-label': s().preview }, view, button(s().closePreview, 'primary', () => box.close()));
  box.addEventListener('close', () => box.remove()); document.body.append(box); box.showModal();
}
function finished(gift, edited) {
  const url = linkOf(gift.id), line = h('input', { value: url, readonly: true, dir: 'ltr', 'aria-label': s().copy, onfocus: () => line.select() });
  const box = dialog(edited ? s().saved : s().done, [h('p', {}, s().doneHint), line, h('div', { class: 'stackup' }, h('a', { class: 'primary', href: whatsapp(gift), target: '_blank', rel: 'noopener' }, s().share), button(s().copy, 'outline', () => copy(url)), h('a', { class: 'outline', href: url, target: '_blank' }, s().view), button(s().close, 'link centre', () => box.close()))]);
  box.addEventListener('close', () => { location.hash = '#/gifts'; });
}

// ---- moving around
let turn = 0;
async function route() {
  const mine = ++turn, [, page = 'gifts', id] = location.hash.split('/');
  try {
    const show = page === 'new' ? await giftPage() : page === 'edit' && id ? await giftPage(id) : page === 'sounds' ? await soundsPage() : await giftsPage();
    if (mine === turn) show();
  } catch (error) {
    if (mine !== turn) return;
    if (error.code === 'signed_out') return signIn(app.classList.contains('shop') ? say(error) : '');
    if (error.code === 'password_not_set') return signIn(say(error));
    frame('gifts', s().gifts, empty(say(error), '', button(s().retry, 'primary', route)));
  }
}
/** Keeps the opened state current: on coming back to the page, and every 20 seconds while it is in view. */
async function keepCurrent() {
  if (!refresh || document.hidden) return;
  try { await refresh(); } catch (error) { if (error.code === 'signed_out' && refresh) signIn(say(error)); }
}
document.addEventListener('visibilitychange', keepCurrent); addEventListener('pageshow', (e) => { if (e.persisted) keepCurrent(); }); setInterval(keepCurrent, 20000);
addEventListener('hashchange', route);
setLang(lang); route();
