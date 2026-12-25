// Synthesizes the film's soundtrack from scratch: no samples, no libraries.
// Warm pad + plucked arpeggio + sub bass + soft drums, and UI sound effects timed by timeline.mjs.
//
//   node audio.mjs           -> out/soundtrack.wav (48 kHz, 16-bit stereo)
//   node audio.mjs petanca   -> out/petanca/soundtrack.wav, on that film's timeline
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { pickFilm } from "./films.mjs";

const { film } = pickFilm(process.argv.slice(2));
const { DURATION, SFX, SCENES, MUSIC } = await film.timeline();
const SR = 48000;
const N = Math.ceil(DURATION * SR);
const L = new Float32Array(N), R = new Float32Array(N);
const TAU = Math.PI * 2;

// deterministic noise
let seed = 0x1234567;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;

const BPM = 100, BEAT = 60 / BPM, BAR = BEAT * 4;
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
// A minor feel with a lift: Am9 - Fmaj7 - C - G6 (MIDI notes)
const CHORDS = [
  { root: 45, notes: [57, 60, 64, 67, 71] },
  { root: 41, notes: [57, 60, 64, 65, 69] },
  { root: 48, notes: [55, 60, 64, 67, 72] },
  { root: 43, notes: [55, 59, 62, 64, 67] },
];
const chordAt = (t) => CHORDS[Math.floor(t / BAR) % CHORDS.length];

function add(i, l, r) { if (i >= 0 && i < N) { L[i] += l; R[i] += r; } }

// --- pad: additive saw-ish voices, detuned, slow swells, one chord per bar
function pad() {
  const bars = Math.ceil(DURATION / BAR);
  for (let b = 0; b < bars; b++) {
    const t0 = b * BAR, ch = CHORDS[b % CHORDS.length];
    const len = BAR + 1.2;
    for (const [ni, m] of ch.notes.slice(0, 4).entries()) {
      for (const det of [-0.12, 0.0, 0.11]) {
        const f = mtof(m) * Math.pow(2, det / 12);
        const pan = 0.5 + det * 3 + (ni - 1.5) * 0.08;
        const s0 = Math.floor(t0 * SR), s1 = Math.min(N, Math.floor((t0 + len) * SR));
        let ph = rnd() * TAU;
        for (let s = s0; s < s1; s++) {
          const tt = (s - s0) / SR;
          const env = Math.min(1, tt / 0.9) * Math.min(1, (len - tt) / 1.2);
          ph += (TAU * f) / SR;
          let v = 0;
          for (let h = 1; h <= 6; h++) v += Math.sin(ph * h) / (h * h * 0.9 + 0.1);
          v *= env * 0.0105;
          add(s, v * (1 - pan), v * pan);
        }
      }
    }
  }
}

// Layers come in and leave over two bars, never on a hard edge.
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const layer = (t, a, b, ramp = BAR * 2) => smooth((t - a) / ramp) * smooth((b - t) / ramp);
// Every note starts and ends at zero, so no envelope edge can click.
const edges = (tt, len, attack, release) => smooth(tt / attack) * smooth((len - tt) / release);

// --- plucked arpeggio with a ping-pong delay
const arpL = new Float32Array(N), arpR = new Float32Array(N);
function arp() {
  const step = BEAT / 2;
  const pattern = [0, 2, 1, 3, 2, 4, 3, 1];
  const [a, b] = [MUSIC.arp, SCENES.outro[1] - 2.5];
  for (let t = a, k = 0; t < b; t += step, k++) {
    const ch = chordAt(t);
    const m = ch.notes[pattern[k % pattern.length]] + 12;
    const f = mtof(m);
    const vel = (k % 4 === 0 ? 1 : 0.72) * (0.55 + 0.45 * layer(t, MUSIC.drums, MUSIC.end + BAR)) * layer(t, a, b);
    const s0 = Math.floor(t * SR), dur = 0.6, len = Math.floor(dur * SR);
    for (let s = 0; s < len && s0 + s < N; s++) {
      const tt = s / SR;
      const env = Math.exp(-tt * 7) * edges(tt, dur, 0.006, 0.08);
      const v = (Math.sin(TAU * f * tt) * 0.8 + Math.sin(TAU * f * 2 * tt) * 0.14 * Math.exp(-tt * 14)) * env * 0.045 * vel;
      arpL[s0 + s] += v * 0.62; arpR[s0 + s] += v * 0.38;
    }
  }
  const d = Math.floor(BEAT * 0.75 * SR);
  for (let s = 0; s < N; s++) {
    const l = arpL[s] + (s >= d ? arpR[s - d] * 0.38 : 0);
    const r = arpR[s] + (s >= d ? arpL[s - d] * 0.38 : 0);
    arpL[s] = l; arpR[s] = r;
    L[s] += l; R[s] += r;
  }
}

// --- bass: one held note per bar on the chord root, overlapping the next one by a soft crossfade
function bass() {
  const [a, b] = [MUSIC.arp, SCENES.outro[1] - 2];
  for (let t = a; t < b; t += BAR) {
    const f = mtof(chordAt(t).root - 12 + 12);
    const dur = BAR + 0.4, s0 = Math.floor(t * SR), len = Math.floor(dur * SR);
    const gain = layer(t + BAR / 2, a, b, BAR * 2.5);
    for (let s = 0; s < len && s0 + s < N; s++) {
      const tt = s / SR;
      const env = edges(tt, dur, 0.18, 0.45) * (0.75 + 0.25 * Math.exp(-tt * 1.5));
      const v = (Math.sin(TAU * f * tt) + 0.22 * Math.sin(TAU * f * 2 * tt)) * env * 0.05 * gain;
      add(s0 + s, v, v);
    }
  }
}

// --- soft drums in the middle section, faded in and out with the scenes
function drums() {
  const [a, b] = [MUSIC.drums, MUSIC.end];
  for (let t = a, k = 0; t < b; t += BEAT, k++) {
    const gain = layer(t, a, b);
    if (k % 2 === 0) { // kick
      const s0 = Math.floor(t * SR), dur = 0.32;
      let ph = 0;
      for (let s = 0; s < dur * SR; s++) {
        const tt = s / SR;
        const f = 48 + 60 * Math.exp(-tt * 28);
        ph += (TAU * f) / SR;
        const v = Math.sin(ph) * Math.exp(-tt * 10) * edges(tt, dur, 0.004, 0.08) * 0.055 * gain;
        add(s0 + s, v, v);
      }
    }
    // closed hat on the off-beat, high-passed and quiet
    const h0 = Math.floor((t + BEAT / 2) * SR), dur = 0.045;
    let prev = 0;
    for (let s = 0; s < dur * SR; s++) {
      const tt = s / SR, n = rnd(); const hp = n - prev; prev = n;
      const v = hp * Math.exp(-tt * 90) * edges(tt, dur, 0.002, 0.02) * 0.009 * gain;
      add(h0 + s, v * 0.8, v);
    }
  }
}

// --- sound effects: soft, short and under the music
function tone(s0, f, dur, amp, decay, attack = 0.004) {
  for (let s = 0; s < dur * SR; s++) {
    const tt = s / SR;
    const v = Math.sin(TAU * f * tt) * Math.exp(-tt * decay) * edges(tt, dur, attack, dur * 0.3) * amp;
    add(s0 + s, v, v);
  }
}
const SFXGEN = {
  // a rounded "bloop" for things that appear
  pop(s0) {
    let ph = 0; const dur = 0.22;
    for (let s = 0; s < dur * SR; s++) {
      const tt = s / SR; const f = 520 + 260 * Math.exp(-tt * 30);
      ph += (TAU * f) / SR;
      const v = Math.sin(ph) * Math.exp(-tt * 16) * edges(tt, dur, 0.005, 0.06) * 0.055;
      add(s0 + s, v, v);
    }
  },
  // a gentle tap for a button press
  click(s0) { tone(s0, 1400, 0.06, 0.03, 90, 0.002); },
  // a small bell for confirmations and screen changes
  tick(s0, f = 1175) { tone(s0, f, 0.35, 0.022, 12); tone(s0, f * 2, 0.2, 0.006, 20); },
  tickHi(s0) { SFXGEN.tick(s0, 1568); SFXGEN.tick(s0 + Math.floor(0.12 * SR), 1976); },
  // air between scenes: low, wide, centred on the cut and well under the music
  whoosh(s0, dur = 1.1, lo = 260, hi = 1500) {
    let y1 = 0, y2 = 0, x1 = 0, x2 = 0, lp = 0;
    const len = Math.floor(dur * SR), start = s0 - Math.floor(len / 2);
    for (let s = 0; s < len; s++) {
      const p = s / len;
      const f = lo + (hi - lo) * Math.sin(Math.PI * p);
      const w0 = (TAU * f) / SR, Q = 0.8, al = Math.sin(w0) / (2 * Q);
      const b0 = al, b2 = -al, a0 = 1 + al, a1 = -2 * Math.cos(w0), a2 = 1 - al;
      const x = rnd();
      const y = (b0 * x + b2 * x2 - a1 * y1 - a2 * y2) / a0;
      x2 = x1; x1 = x; y2 = y1; y1 = y;
      lp += (y - lp) * 0.25;
      const env = Math.sin(Math.PI * p) ** 3 * 0.05;
      add(start + s, lp * env * (1 - p * 0.5), lp * env * (0.5 + p * 0.5));
    }
  },
  // a boule landing on gravel: a low knock and a short spray of grit
  thud(s0) {
    let ph = 0, lp = 0; const dur = 0.7;
    for (let s = 0; s < dur * SR; s++) {
      const tt = s / SR; ph += (TAU * (46 + 90 * Math.exp(-tt * 38))) / SR; lp += (rnd() - lp) * 0.32;
      const v = (Math.sin(ph) * Math.exp(-tt * 13) * 0.3 + lp * Math.exp(-tt * 11) * 0.16) * edges(tt, dur, 0.002, 0.2);
      add(s0 + s, v, v);
    }
  },
  // steel against steel: partials that do not line up, and gone quickly
  clack(s0) {
    SFXGEN.thud(s0);
    [[2140, 1, 26], [3370, 0.8, 30], [5210, 0.55, 40], [7480, 0.35, 55], [1180, 0.5, 34]].forEach(([f, a, d]) => tone(s0, f, 0.5, 0.075 * a, d, 0.0008));
  },
  // a boule rolling over small stones, slowing down
  roll(s0, dur = 3.4) {
    let lp = 0, hp = 0;
    for (let s = 0; s < dur * SR; s++) {
      const tt = s / SR, k = 1 - tt / dur; lp += (rnd() - lp) * (0.03 + 0.10 * k); hp += (lp - hp) * 0.004;
      const v = (lp - hp) * (0.6 + 0.4 * Math.sin(TAU * (3 + 9 * k) * tt)) * k * k * smooth(tt / 0.25) * 0.42;
      add(s0 + s, v * 0.85, v);
    }
  },
  // a rising chime on chord tones instead of a noise sweep
  sweep(s0) {
    [69, 72, 76, 79, 81, 84].forEach((m, i) => tone(s0 + Math.floor(i * 0.075 * SR), mtof(m + 12), 0.9, 0.018, 4.5));
  },
};

pad(); arp(); bass(); drums();
for (const e of SFX) SFXGEN[e.kind](Math.floor(e.t * SR));

// master: fades, soft clip, 16-bit
const buf = Buffer.alloc(44 + N * 4);
buf.write("RIFF", 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write("WAVE", 8);
buf.write("fmt ", 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
buf.write("data", 36); buf.writeUInt32LE(N * 4, 40);
let peak = 0;
for (let s = 0; s < N; s++) peak = Math.max(peak, Math.abs(L[s]), Math.abs(R[s]));
const gain = 0.6 / Math.max(peak, 1e-6); // about -16 LUFS: background music, not a jingle
for (let s = 0; s < N; s++) {
  const t = s / SR;
  const fade = smooth(t / 1.2) * smooth((DURATION - t) / 3);
  const l = Math.tanh(L[s] * gain * fade), r = Math.tanh(R[s] * gain * fade);
  buf.writeInt16LE(Math.round(l * 32767), 44 + s * 4);
  buf.writeInt16LE(Math.round(r * 32767), 46 + s * 4);
}
mkdirSync(film.out, { recursive: true });
writeFileSync(join(film.out, "soundtrack.wav"), buf);
console.log(`soundtrack.wav: ${DURATION}s, peak ${peak.toFixed(3)} -> normalized`);
