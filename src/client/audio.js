/** One mixer: music and effects meet in a master gain, so mute silences everything at once. */
let ctx, master, musicGain, fxGain, player, muted = false, wanted = false;

function boot() {
  if (ctx) return;
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  master = ctx.createGain(); musicGain = ctx.createGain(); fxGain = ctx.createGain();
  master.gain.value = muted ? 0 : 1; musicGain.gain.value = 0; fxGain.gain.value = .5;
  musicGain.connect(master); fxGain.connect(master); master.connect(ctx.destination);
}
const ramp = (param, value, seconds) => {
  const now = ctx.currentTime;
  param.cancelScheduledValues(now); param.setValueAtTime(param.value, now); param.linearRampToValueAtTime(value, now + seconds);
};
export function prepareMusic(src) {
  player?.pause(); player = null;
  if (!src) return;
  player = new Audio(); player.loop = true; player.preload = 'auto'; player.src = src;
}
/** Must run inside a touch or click: phones allow sound only then. */
export function startMusic() {
  boot(); ctx.resume(); wanted = true;
  if (!player) return;
  if (!player.wired) { ctx.createMediaElementSource(player).connect(musicGain); player.wired = true; }
  player.play().then(() => ramp(musicGain.gain, .42, 3.5)).catch(() => {});
}
/** Lifts or lowers the music slowly, following the scene. */
export const musicLevel = (value, seconds) => ctx && ramp(musicGain.gain, value, seconds);
export function rewindMusic() { if (player?.wired) { musicLevel(.12, .4); setTimeout(() => { player.currentTime = 0; musicLevel(.42, 2.5); }, 450); } }
export function setMuted(value) { muted = value; if (ctx) ramp(master.gain, value ? 0 : 1, .25); }
export const isMuted = () => muted;
document.addEventListener('visibilitychange', () => {
  if (!ctx || !wanted) return;
  if (document.hidden) { player?.pause(); ctx.suspend(); } else { ctx.resume(); player?.play().catch(() => {}); }
});

function noise(seconds) {
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate), data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) { const white = Math.random() * 2 - 1; last = .55 * last + .45 * white; data[i] = last * (.75 + .25 * Math.sin(i * .0021) * Math.sin(i * .00037)); }
  const source = ctx.createBufferSource(); source.buffer = buffer; return source;
}
function brush(at, seconds, from, to, level, q = .8) {
  const source = noise(seconds), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
  filter.type = 'bandpass'; filter.Q.value = q; filter.frequency.setValueAtTime(from, at); filter.frequency.exponentialRampToValueAtTime(to, at + seconds);
  gain.gain.setValueAtTime(0, at); gain.gain.linearRampToValueAtTime(level, at + seconds * .3); gain.gain.linearRampToValueAtTime(0, at + seconds);
  source.connect(filter).connect(gain).connect(fxGain); source.start(at);
}
function bell(at, hz, level, length = 1.8) {
  for (const [ratio, share] of [[1, 1], [2.01, .28], [3.02, .1]]) {
    const osc = ctx.createOscillator(), gain = ctx.createGain(); osc.frequency.value = hz * ratio;
    gain.gain.setValueAtTime(0, at); gain.gain.linearRampToValueAtTime(level * share, at + .008); gain.gain.exponentialRampToValueAtTime(.0001, at + length / ratio);
    osc.connect(gain).connect(fxGain); osc.start(at); osc.stop(at + length);
  }
}
function thump(at, from, to, level, length) {
  const osc = ctx.createOscillator(), gain = ctx.createGain(); osc.frequency.setValueAtTime(from, at); osc.frequency.exponentialRampToValueAtTime(to, at + length);
  gain.gain.setValueAtTime(level, at); gain.gain.exponentialRampToValueAtTime(.0001, at + length); osc.connect(gain).connect(fxGain); osc.start(at); osc.stop(at + length);
}
const effects = {
  ribbon: (t) => { brush(t, .55, 1400, 4200, .16); bell(t + .18, 1046.5, .035, 1.4); },
  seal: (t) => { thump(t, 170, 62, .5, .16); brush(t + .02, .09, 3200, 1500, .3, 1.4); },
  paper: (t) => { brush(t, 2.9, 1100, 3000, .1, .5); brush(t + .25, 1.6, 2600, 4800, .05, .7); },
  burst: (t) => { thump(t, 240, 70, .32, .2); brush(t, .28, 900, 5200, .34, .5); brush(t + .25, 2.4, 5200, 3400, .06, .6); [1396.9, 1760, 2093, 2637, 3136].forEach((hz, i) => bell(t + .12 + i * .085, hz, .034 - i * .003, 2.2)); },
  soft: (t) => { bell(t, 1318.5, .03, 1.2); bell(t + .09, 1760, .022, 1.4); },
};
export function sound(name) { if (ctx && ctx.state !== 'closed') effects[name]?.(ctx.currentTime + .02); }
