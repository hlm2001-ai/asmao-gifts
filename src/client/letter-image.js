import { scallopPath } from './scallop.js';
import { t } from './i18n.js';

const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

/** Draws the letter as a picture the recipient can keep. */
export async function letterImage(gift, dir) {
  const words = t();
  const [cloth, bow, logo] = await Promise.all([load('/art/cloth.webp'), load('/art/bow.webp'), load('/art/logo.webp')]);
  await Promise.all(['600 60px "El Messiri"', '500 60px "Mirza"'].map((f) => document.fonts.load(f, `${gift.message}${gift.to}A`)));
  const W = 1080, X = 90, CW = W - 2 * X, inner = CW - 180, c = document.createElement('canvas'), g = c.getContext('2d');
  const size = gift.message.length > 600 ? 38 : gift.message.length > 280 ? 44 : 52, lead = size * 1.75;
  g.font = `500 ${size}px "Mirza"`;
  const lines = [];
  for (const para of gift.message.split('\n')) {
    let row = '';
    for (const word of para.split(' ')) {
      const next = row ? `${row} ${word}` : word;
      if (g.measureText(next).width > inner && row) { lines.push(row); row = word; } else row = next;
    }
    lines.push(row);
  }
  const top = 190, body = top + 470, CH = 470 + lines.length * lead + 500;
  c.width = W; c.height = Math.round(top + CH + 110);
  g.fillStyle = g.createPattern(cloth, 'repeat'); g.save(); g.scale(1.4, 1.4); g.fillRect(0, 0, W, c.height); g.restore();
  g.save(); g.translate(X, top); g.shadowColor = 'rgba(90,40,5,.45)'; g.shadowBlur = 40; g.shadowOffsetY = 22; g.fillStyle = '#F7E2A0'; g.fill(new Path2D(scallopPath(CW, CH, 38))); g.restore();
  g.fillStyle = '#FFFBF0'; g.fillRect(X + 44, top + 44, CW - 88, CH - 88);
  g.drawImage(bow, W / 2 - 270, top - 160, 540, 540);
  g.textAlign = 'center'; g.direction = dir;
  const text = (value, y, font, color, max = inner) => {
    g.font = font; g.fillStyle = color; const w = g.measureText(value).width;
    if (w > max) g.font = font.replace(/(\d+)px/, (_, n) => `${Math.floor(n * max / w)}px`);
    g.fillText(value, W / 2, y);
  };
  text(`${words.to} ${gift.to}`, top + 420, '600 88px "El Messiri"', '#B8460C');
  lines.forEach((row, i) => text(row, body + 50 + i * lead, `500 ${size}px "Mirza"`, '#542408', inner + 20));
  const end = body + 50 + lines.length * lead;
  text(words.sign[gift.occasion], end + 34, '500 44px "Mirza"', '#542408');
  text(gift.from, end + 118, '600 70px "El Messiri"', '#B8460C');
  g.drawImage(logo, W / 2 - 80, end + 160, 160, 160 * logo.height / logo.width);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('image'))), 'image/jpeg', .92));
}
export async function saveImage(blob, name) {
  const file = new File([blob], name, { type: 'image/jpeg' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (error) { if (error.name === 'AbortError') return; }
  }
  const link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = name; document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 20000);
}
