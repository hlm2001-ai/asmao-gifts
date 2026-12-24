/** Tiny element builder. Text always goes in as text, never as HTML. */
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props || {})) {
    if (value == null || value === false) continue;
    if (key === 'class') el.className = value;
    else if (key === 'style') el.style.cssText = value;
    else if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else if (key in el && typeof value !== 'string') el[key] = value;
    else el.setAttribute(key, value === true ? '' : value);
  }
  el.append(...children.flat(3).filter((c) => c != null && c !== false));
  return el;
}
export function icon(paths, size = 20, fill = false) {
  const span = document.createElement('span');
  span.style.cssText = 'display:inline-flex';
  span.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill ? 'currentColor' : 'none'}" stroke="${fill ? 'none' : 'currentColor'}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
  return span;
}
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** Shrinks the type until a long name fits on its line; a very long one takes two lines instead of being cut. */
export function fit(el) {
  el.style.cssText = ''; const base = parseFloat(getComputedStyle(el).fontSize); let k = 1;
  const wide = () => el.scrollWidth > el.clientWidth + 1;
  while (wide() && k > .56) { k -= .04; el.style.fontSize = `${base * k}px`; }
  if (!wide()) return;
  Object.assign(el.style, { whiteSpace: 'normal', overflowWrap: 'anywhere', textWrap: 'balance', lineHeight: '1.3' });
  k *= .88; el.style.fontSize = `${base * k}px`;
  const lines = () => el.scrollHeight / (parseFloat(getComputedStyle(el).fontSize) * 1.3);
  while (lines() > 2.3 && k > .3) { k -= .03; el.style.fontSize = `${base * k}px`; }
}
