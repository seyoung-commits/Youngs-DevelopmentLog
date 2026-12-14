import { read, save } from './local.js';

let ctx, master, beat;
export let audible = read('sound', true);
export function unlock() {
  if (!audible || !window.AudioContext) return;
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.38;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
}
export function toggleSound() {
  audible = !audible;
  save('sound', audible);
  unlock();
  if (master) master.gain.value = audible ? 0.38 : 0;
  if (audible) effect('tap');
  return audible;
}
function tone(hz, len, vol, delay = 0, type = 'sine', end = hz) {
  if (!ctx || !audible || document.hidden) return;
  const source = ctx.createOscillator(),
    gain = ctx.createGain(),
    start = ctx.currentTime + delay;
  source.type = type;
  source.frequency.setValueAtTime(hz, start);
  source.frequency.exponentialRampToValueAtTime(end, start + len);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(vol, start + 0.009);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + len);
  source.connect(gain).connect(master);
  source.start(start);
  source.stop(start + len + 0.01);
}
const notes = [523, 587, 659, 392, 440, 494, 262, 294, 330];
export function sing(cells, duck = false) {
  cells.forEach((cell) => {
    const f = notes[cell - 1];
    tone(f, 0.36, 0.31, 0, 'triangle');
    tone(f * 2, 0.28, 0.13, 0.014, 'sine', f * 2);
    tone(f * (duck ? 0.9 : 1.18), 0.13, 0.09, 0, 'square', f);
  });
}
export function effect(type) {
  const chords = {
    tap: [784, 1046],
    clear: [523, 659, 784, 1046, 1318],
    miss: [311, 293, 220, 146],
    next: [659, 784, 988],
    start: [392, 523, 784],
  };
  if (type === 'crash') {
    tone(340, 0.33, 0.48, 0, 'triangle', 44);
    [2217, 1568, 1976, 2637, 1318, 2349, 1397].forEach((f, i) =>
      tone(f, 0.29, 0.13, i * 0.028, 'sine', f * 0.8),
    );
  }
  chords[type]?.forEach((f, i) =>
    tone(f, 0.42, 0.25, i * (type === 'tap' ? 0.044 : 0.085), 'triangle'),
  );
}
export function music(on) {
  clearInterval(beat);
  if (!on) return;
  let i = 0;
  const bar = [
    523, 0, 659, 784, 0, 659, 0, 392, 440, 0, 523, 659, 0, 0, 392, 0, 349, 0, 440, 523, 784, 0, 659, 0,
    587, 523, 494, 0, 392, 0, 0, 0,
  ];
  beat = setInterval(() => {
    if (i % 4 === 0) tone([131, 165, 110, 131, 87, 110, 98, 98][i / 4], 1.1, 0.065);
    if (bar[i]) tone(bar[i], 0.68, 0.07);
    i = (i + 1) % bar.length;
  }, 285);
}
