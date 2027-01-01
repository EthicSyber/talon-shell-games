// Sound. The title track is a file; every fight sound and the fight beat are made here.
let ctx, out, musicOut, noise, title, on = { sound: true, music: true }, beat = null, wanted = null;

export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor(); comp.connect(ctx.destination);
    out = ctx.createGain(); out.gain.value = on.sound ? 0.5 : 0; out.connect(comp);
    musicOut = ctx.createGain(); musicOut.gain.value = on.music ? 0.2 : 0; musicOut.connect(comp);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume();
  if (wanted) music(wanted);
}
export function settings(s) {
  on = { ...on, ...s };
  if (out) { out.gain.value = on.sound ? 0.5 : 0; musicOut.gain.value = on.music ? 0.2 : 0; }
  if (title) { title.volume = 0.55; if (!on.music) title.pause(); else if (wanted === 'title') title.play().catch(() => {}); }
}
function tone(type, f0, f1, len, vol = 0.3, at = 0, dest = out) {
  if (!ctx) return; const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); o.connect(g).connect(dest); o.start(t); o.stop(t + len + 0.02);
}
function hiss(type, f0, f1, len, vol = 0.3, at = 0, q = 1, dest = out) {
  if (!ctx) return; const t = ctx.currentTime + at, s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); s.connect(b).connect(g).connect(dest); s.start(t, Math.random() * 0.5, len + 0.02);
}
const S = {
  swing: () => hiss('bandpass', 900, 2600, 0.12, 0.12, 0, 1.5),
  hit: () => { hiss('lowpass', 3200, 300, 0.13, 0.5); tone('sine', 170, 55, 0.16, 0.5); },
  heavy: () => { hiss('lowpass', 5000, 160, 0.3, 0.7); tone('sine', 130, 34, 0.38, 0.8); tone('square', 90, 40, 0.1, 0.15); },
  block: () => { tone('triangle', 700, 320, 0.1, 0.25); hiss('highpass', 2500, 5000, 0.06, 0.14); },
  perfect: () => { tone('triangle', 1200, 1800, 0.18, 0.3); tone('sine', 1800, 2700, 0.26, 0.2, 0.05); },
  crush: () => { hiss('highpass', 4000, 900, 0.45, 0.5); tone('sawtooth', 500, 60, 0.4, 0.3); },
  bullet: () => { hiss('lowpass', 6000, 400, 0.12, 0.6); tone('square', 240, 60, 0.07, 0.25); },
  bolt: () => tone('sawtooth', 1300, 160, 0.22, 0.2),
  blast: () => { tone('sawtooth', 700, 70, 0.35, 0.3); hiss('bandpass', 1800, 300, 0.3, 0.3); },
  beam: () => { tone('sawtooth', 220, 180, 0.5, 0.25); tone('square', 1500, 700, 0.5, 0.08); hiss('bandpass', 2400, 1200, 0.5, 0.25); },
  beep: () => tone('square', 1500, 1500, 0.05, 0.1),
  boom: () => { hiss('lowpass', 6000, 120, 0.6, 0.8); tone('sine', 120, 30, 0.55, 0.9); tone('sawtooth', 900, 90, 0.25, 0.18); },
  port: () => { tone('sine', 300, 1900, 0.16, 0.2); hiss('bandpass', 700, 4000, 0.18, 0.2); },
  form: () => { tone('sawtooth', 90, 420, 0.5, 0.25); tone('triangle', 420, 1260, 0.5, 0.2, 0.1); },
  super: () => { tone('sawtooth', 60, 520, 0.7, 0.35); hiss('bandpass', 300, 5000, 0.7, 0.35); tone('sine', 1040, 1040, 0.5, 0.16, 0.55); },
  pickup: () => { tone('triangle', 660, 660, 0.08, 0.25); tone('triangle', 990, 990, 0.16, 0.25, 0.08); },
  deny: () => tone('square', 160, 120, 0.1, 0.1),
  ui: () => tone('triangle', 720, 860, 0.05, 0.14),
  round: () => { tone('sawtooth', 110, 110, 0.5, 0.25); tone('triangle', 440, 440, 0.4, 0.2); },
  go: () => { tone('sawtooth', 220, 220, 0.6, 0.25); tone('triangle', 880, 880, 0.5, 0.25); hiss('highpass', 3000, 6000, 0.3, 0.2); },
  ko: () => { hiss('lowpass', 7000, 60, 1.2, 0.8); tone('sine', 110, 26, 1.3, 0.9); },
};
export const play = (n) => S[n]?.();

export function music(which) {
  wanted = which;
  if (which === 'title') {
    stopBeat();
    if (!title) { title = new Audio('audio/title.mp3'); title.loop = true; title.preload = 'none'; title.volume = 0.55; }
    if (on.music) title.play().catch(() => {});
  } else { if (title && !title.paused) fade(title); which === 'fight' ? startBeat() : stopBeat(); }
}
function fade(a) { const t = setInterval(() => { if (wanted === 'title') { clearInterval(t); a.volume = 0.55; return; } a.volume = Math.max(0, a.volume - 0.05); if (a.volume <= 0.01) { a.pause(); a.volume = 0.55; clearInterval(t); } }, 60); }
export function hush(quiet) { if (quiet) { stopBeat(); title?.pause(); } else if (wanted) music(wanted); }

// A sixteen-step bass and drum loop that shifts key every four bars.
const BASS = [0, 0, 12, 0, 0, 7, 0, 10, 0, 0, 12, 0, 3, 0, 5, 7], KEYS = [41.2, 41.2, 49, 36.7];
function startBeat() {
  if (beat || !ctx) return; let step = 0, next = ctx.currentTime + 0.1;
  beat = setInterval(() => {
    if (ctx.state !== 'running') { next = ctx.currentTime + 0.1; return; }
    while (next < ctx.currentTime + 0.25) {
      const at = Math.max(0, next - ctx.currentTime), i = step % 16, root = KEYS[Math.floor(step / 64) % 4];
      tone('sawtooth', root * 2 ** (BASS[i] / 12), root * 2 ** (BASS[i] / 12), 0.11, 0.5, at, musicOut);
      if (i % 4 === 0) tone('sine', 120, 38, 0.16, 1, at, musicOut);
      if (i % 8 === 4) hiss('bandpass', 1900, 900, 0.14, 0.7, at, 0.7, musicOut);
      if (i % 2) hiss('highpass', 8000, 9000, 0.03, 0.25, at, 1, musicOut);
      if (step % 32 === 0) tone('triangle', root * 8, root * 8, 1.6, 0.18, at, musicOut);
      step++; next += 60 / 132 / 4;
    }
  }, 60);
}
function stopBeat() { clearInterval(beat); beat = null; }
