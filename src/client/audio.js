/** One mixer: music and effects meet in a master gain, so mute silences everything at once. */
let ctx, master, musicGain, fxGain, player, muted = false, wanted = false, stopTimer;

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
/** Call on the first touch: phones allow sound only after one, and the player is then ready for the opening. */
export function unlockSound() {
  boot(); ctx.resume();
  if (player && !player.wired) { ctx.createMediaElementSource(player).connect(musicGain); player.wired = true; }
}
/** Starts the chosen track from its beginning, at its own level. Must run inside a touch or click. */
export function startMusic() {
  unlockSound(); if (!player) return;
  clearTimeout(stopTimer); wanted = true; player.currentTime = 0;
  player.play().then(() => ramp(musicGain.gain, 1, .25)).catch(() => {});
}
export function stopMusic() {
  wanted = false; if (!player?.wired) return;
  ramp(musicGain.gain, 0, .5); stopTimer = setTimeout(() => player.pause(), 550);
}
export function setMuted(value) { muted = value; if (ctx) ramp(master.gain, value ? 0 : 1, .25); }
export const isMuted = () => muted;
document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) { player?.pause(); ctx.suspend(); } else { ctx.resume(); if (wanted) player?.play().catch(() => {}); }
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
function thump(at, from, to, level, length) {
  const osc = ctx.createOscillator(), gain = ctx.createGain(); osc.frequency.setValueAtTime(from, at); osc.frequency.exponentialRampToValueAtTime(to, at + length);
  gain.gain.setValueAtTime(level, at); gain.gain.exponentialRampToValueAtTime(.0001, at + length); osc.connect(gain).connect(fxGain); osc.start(at); osc.stop(at + length);
}
// Only quiet paper and wax sounds, with no notes of their own, so nothing clashes with the music.
const effects = {
  ribbon: (t) => brush(t, .55, 1400, 4200, .14),
  seal: (t) => { thump(t, 170, 62, .4, .16); brush(t + .02, .09, 3200, 1500, .22, 1.4); },
  paper: (t) => brush(t, 2.4, 1100, 3000, .06, .5),
  burst: (t) => { brush(t, .28, 900, 5200, .2, .5); brush(t + .25, 1.8, 5200, 3400, .035, .6); },
};
export function sound(name) { if (ctx && ctx.state !== 'closed') effects[name]?.(ctx.currentTime + .02); }
