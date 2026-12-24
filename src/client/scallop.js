/** The scalloped outline used on every card. It is redrawn when the card changes size, so the bumps stay round. */
export function scallopPath(w, h, s) {
  const nx = Math.max(2, Math.round((w - s) / s)), ny = Math.max(2, Math.round((h - s) / s));
  const sx = (w - s) / nx, sy = (h - s) / ny, m = s / 2, f = (n) => n.toFixed(2);
  return `M${m} ${m}` + `a${f(sx / 2)} ${f(sx / 2)} 0 0 1 ${f(sx)} 0`.repeat(nx) + `a${f(sy / 2)} ${f(sy / 2)} 0 0 1 0 ${f(sy)}`.repeat(ny)
    + `a${f(sx / 2)} ${f(sx / 2)} 0 0 1 ${f(-sx)} 0`.repeat(nx) + `a${f(sy / 2)} ${f(sy / 2)} 0 0 1 0 ${f(-sy)}`.repeat(ny) + 'z';
}
const NS = 'http://www.w3.org/2000/svg';
export function scallop(el, { bump = 14, inset = 16, edge = '#F7E2A0', fill = '#FFFBF0' } = {}) {
  const svg = document.createElementNS(NS, 'svg'), path = document.createElementNS(NS, 'path'), rect = document.createElementNS(NS, 'rect');
  svg.classList.add('edge'); svg.setAttribute('aria-hidden', 'true');
  path.setAttribute('fill', edge); rect.setAttribute('fill', fill);
  svg.append(path, rect); el.classList.add('scallop'); el.prepend(svg);
  const draw = () => {
    const w = el.offsetWidth, h = el.offsetHeight;
    if (!w || !h) return;
    const u = typeof bump === 'function' ? bump() : bump, i = typeof inset === 'function' ? inset() : inset;
    path.setAttribute('d', scallopPath(w, h, u));
    for (const [k, v] of Object.entries({ x: i, y: i, width: Math.max(0, w - 2 * i), height: Math.max(0, h - 2 * i) })) rect.setAttribute(k, v);
  };
  new ResizeObserver(draw).observe(el); draw();
  return el;
}
