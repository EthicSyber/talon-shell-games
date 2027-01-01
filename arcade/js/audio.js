// All sound is synthesised here, so there are no audio files to load.
let ctx, master, music, muted = false, song = null, step = 0, next = 0, timer = 0;

export function wake() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = muted ? 0 : 0.6; master.connect(ctx.destination);
    music = ctx.createGain(); music.gain.value = 0.34; music.connect(master);
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
}
export function setMuted(m) { muted = m; if (master) master.gain.setTargetAtTime(m ? 0 : 0.6, ctx.currentTime, 0.02); }

function tone(type, f1, f2, time, vol, at = ctx.currentTime, out = master) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type;
  o.frequency.setValueAtTime(f1, at); if (f2 !== f1) o.frequency.exponentialRampToValueAtTime(f2, at + time);
  g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + time);
  o.connect(g).connect(out); o.start(at); o.stop(at + time);
}
let noiseBuffer;
function noise(time, vol, freq, at = ctx.currentTime, out = master) {
  if (!noiseBuffer) { noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuffer.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuffer; f.type = 'bandpass'; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + time); s.connect(f).connect(g).connect(out); s.start(at); s.stop(at + time);
}

const sounds = {
  laser: () => tone('sawtooth', 900, 160, 0.09, 0.07),
  hit: () => tone('square', 260, 120, 0.05, 0.07),
  kill: () => { noise(0.22, 0.4, 900); tone('square', 420, 60, 0.18, 0.09); },
  good: () => { tone('triangle', 660, 660, 0.09, 0.2); tone('triangle', 990, 990, 0.16, 0.2, ctx.currentTime + 0.07); },
  bad: () => tone('sawtooth', 160, 90, 0.22, 0.16),
  hurt: () => { tone('sawtooth', 120, 40, 0.35, 0.3); noise(0.3, 0.4, 300); },
  emp: () => { tone('sine', 70, 1400, 0.4, 0.22); noise(0.6, 0.5, 1800); },
  deflect: () => { tone('triangle', 740, 1200, 0.08, 0.2); noise(0.05, 0.25, 3000); },
  level: () => [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, 0.2, 0.18, ctx.currentTime + i * 0.08)),
  win: () => [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone('sawtooth', f, f, 0.42, 0.08, ctx.currentTime + i * 0.11)),
  lose: () => [392, 311, 262, 131].forEach((f, i) => tone('sawtooth', f, f * 0.96, 0.4, 0.11, ctx.currentTime + i * 0.17)),
  tick: () => tone('square', 1200, 1200, 0.03, 0.05),
};
export function play(name) { if (ctx && !muted && ctx.state === 'running') sounds[name](); }

// Sixteenth-note patterns: bass offsets in semitones, and null for a rest.
const songs = {
  menu: { bpm: 92, root: 41, bass: [0, null, null, 0, null, null, 7, null, 0, null, null, 3, null, null, -2, null], kick: 8, hat: 0 },
  defense: { bpm: 124, root: 43, bass: [0, null, 0, 0, null, 0, 3, null, 0, null, 0, 0, 5, null, 3, null], kick: 4, hat: 2 },
  specter: { bpm: 104, root: 45, bass: [0, null, null, 7, null, null, 12, null, 10, null, null, 7, null, 3, null, null], kick: 8, hat: 4 },
  overdrive: { bpm: 132, root: 42, bass: [0, 0, null, 12, 0, 0, null, 10, 0, 0, null, 7, 3, 3, null, 5], kick: 4, hat: 2 },
  riot: { bpm: 140, root: 40, bass: [0, null, 0, null, 0, null, 1, null, 0, null, 0, null, 6, null, 5, null], kick: 4, hat: 2 },
  quantum: { bpm: 148, root: 38, bass: [0, 0, 12, 0, 0, 11, 0, 0, 10, 0, 0, 8, 0, 7, 6, 1], kick: 4, hat: 2 },
};
const freq = n => 440 * 2 ** ((n - 69) / 12);
function schedule() {
  if (!ctx || !song || ctx.state !== 'running') return;
  if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
  while (next < ctx.currentTime + 0.25) {
    const s = songs[song], len = 15 / s.bpm, i = step % 16, n = s.bass[i];
    if (n !== null) { tone('sawtooth', freq(s.root + n), freq(s.root + n), len * 1.5, 0.22, next, music); tone('sine', freq(s.root + n - 12), freq(s.root + n - 12), len * 1.8, 0.4, next, music); }
    if (i % s.kick === 0) tone('sine', 150, 42, 0.16, 0.9, next, music);
    if (s.kick === 4 && i % 8 === 4) noise(0.13, 0.5, 1700, next, music);
    if (s.hat && i % s.hat === s.hat / 2) noise(0.03, 0.3, 8000, next, music);
    if (step % 64 >= 32 && i % 4 === 2) tone('triangle', freq(s.root + 36 + (n ?? 7)), freq(s.root + 36 + (n ?? 7)), 0.3, 0.12, next, music);
    next += len; step++;
  }
}
export function playSong(name) { if (song !== name) { song = name; step = 0; } if (!timer) timer = setInterval(schedule, 80); }
export function duck(on) { if (music) music.gain.setTargetAtTime(on ? 0.1 : 0.34, ctx.currentTime, 0.1); }
