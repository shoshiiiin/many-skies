// The orchestra: koto and shamisen (computed strings), bamboo flute, strings, choir and drums.
import { hz } from './engine.js';

/** Karplus-Strong: a burst of noise runs in circles through a soft filter and becomes a plucked string. */
function pluck(ctx, midi, { seconds, bright, damp }) {
  const rate = ctx.sampleRate,
    n = Math.floor(rate * seconds),
    buffer = ctx.createBuffer(1, n, rate),
    out = buffer.getChannelData(0),
    exact = rate / hz(midi) - 0.5,
    size = Math.floor(exact),
    part = exact - size,
    line = new Float32Array(size + 1);
  let last = 0;
  for (let i = 0; i <= size; i++) {
    const x = Math.random() * 2 - 1;
    last = last * (1 - bright) + x * bright;
    line[i] = last * (i / size < 0.18 ? -0.6 : 1);
  }
  let peak = 0;
  for (let i = 0, p = 0, before = 0; i < n; i++) {
    const a = line[p],
      b = line[(p + 1) % (size + 1)],
      tuned = a * part + b * (1 - part),
      y = (tuned + before) * 0.5 * damp;
    before = tuned;
    line[p] = y;
    p = (p + 1) % (size + 1);
    out[i] = a;
    peak = Math.max(peak, Math.abs(a));
  }
  const fade = Math.floor(rate * 0.12);
  for (let i = 0; i < n; i++) out[i] = (out[i] / peak) * Math.min(1, (n - i) / fade) * Math.min(1, i / 24);
  return buffer;
}

export function createInstruments(engine) {
  const { ctx, tone, noise, sample, output } = engine,
    strings = new Map();
  const buffer = (kind, midi, options) => {
    const key = `${kind}${midi}`;
    if (!strings.has(key)) strings.set(key, pluck(ctx, midi, options));
    return strings.get(key);
  };
  const desk = {
    koto: output('music', { gain: 0.42, wet: 0.35, pan: -0.25 }),
    shamisen: output('music', { gain: 0.4, wet: 0.16, pan: 0.22 }),
    flute: output('music', { gain: 0.34, wet: 0.5, pan: 0.08 }),
    strings: output('music', { gain: 0.2, wet: 0.4 }),
    pad: output('music', { gain: 0.15, wet: 0.5 }),
    choir: output('music', { gain: 0.3, wet: 0.6 }),
    bass: output('music', { gain: 0.42, wet: 0.04 }),
    taiko: output('music', { gain: 0.85, wet: 0.3 }),
    small: output('music', { gain: 0.5, wet: 0.22, pan: 0.15 }),
  };

  /** A held voice made of several oscillators, one filter and a late vibrato. */
  function voice(out, t, midi, beats, { v, type, detune, cut, attack, release, vibrato = 0, scoop = 0, formants }) {
    const g = ctx.createGain(),
      end = t + beats,
      f = hz(midi),
      peak = Math.max(v, 0.0002);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.setValueAtTime(peak, Math.max(t + attack, end - 0.02));
    g.gain.exponentialRampToValueAtTime(0.0001, Math.max(t + attack, end - 0.02) + release);
    const stop = Math.max(t + attack, end) + release + 0.05,
      lfo = vibrato ? ctx.createOscillator() : null,
      depth = vibrato ? ctx.createGain() : null;
    if (lfo) {
      lfo.frequency.value = 5.1;
      depth.gain.setValueAtTime(0, t);
      depth.gain.linearRampToValueAtTime(vibrato, t + Math.min(0.5, beats * 0.6));
      lfo.connect(depth);
      lfo.start(t);
      lfo.stop(stop);
    }
    const filters = (formants ?? [[cut, 0.6, 1]]).map(([freq, q, level]) => {
      const b = ctx.createBiquadFilter(),
        l = ctx.createGain();
      b.type = formants ? 'bandpass' : 'lowpass';
      b.frequency.value = freq;
      b.Q.value = q;
      l.gain.value = level;
      b.connect(l).connect(g);
      return b;
    });
    for (const cents of detune) {
      const o = ctx.createOscillator();
      o.type = type;
      o.detune.setValueAtTime(cents - scoop, t);
      if (scoop) o.detune.linearRampToValueAtTime(cents, t + 0.09);
      o.frequency.value = f;
      depth?.connect(o.detune);
      filters.forEach((b) => o.connect(b));
      o.start(t);
      o.stop(stop);
    }
    g.connect(out);
  }

  return {
    koto(t, midi, v = 0.7) {
      sample(desk.koto, t, buffer('koto', midi, { seconds: 2.6, bright: 0.55, damp: 0.9965 }), { v });
    },
    shamisen(t, midi, v = 0.7) {
      sample(desk.shamisen, t, buffer('shamisen', midi, { seconds: 0.9, bright: 0.95, damp: 0.987 }), { v });
      noise(desk.shamisen, t, { f: 2600, q: 1.4, a: 0.001, d: 0.025, v: v * 0.35 });
    },
    flute(t, midi, beats, v = 0.7) {
      const f = hz(midi + 12),
        note = midi + 12;
      voice(desk.flute, t, note, beats, {
        v: v * 0.62,
        type: 'sine',
        detune: [0],
        cut: 5200,
        attack: 0.07,
        release: 0.16,
        vibrato: 17,
        scoop: 55,
      });
      voice(desk.flute, t, note, beats, {
        v: v * 0.14,
        type: 'triangle',
        detune: [1200],
        cut: 4200,
        attack: 0.09,
        release: 0.12,
        vibrato: 17,
        scoop: 55,
      });
      noise(desk.flute, t, { f: f * 1.02, q: 5, a: 0.03, h: beats * 0.6, d: 0.2, v: v * 0.26 });
      noise(desk.flute, t, { f: 3400, q: 0.8, a: 0.004, d: 0.06, v: v * 0.1 });
    },
    strings: (t, midi, beats, v = 0.6) =>
      voice(desk.strings, t, midi, beats, {
        v,
        type: 'sawtooth',
        detune: [-9, 0, 8, 1200],
        cut: 2900,
        attack: 0.05,
        release: 0.2,
        vibrato: 13,
      }),
    low: (t, midi, beats, v = 0.7) =>
      voice(desk.strings, t, midi - 12, beats, {
        v,
        type: 'sawtooth',
        detune: [-10, 7, -1200],
        cut: 1250,
        attack: 0.02,
        release: 0.12,
      }),
    pad(t, notes, beats, v = 0.6) {
      for (const n of notes)
        voice(desk.pad, t, n, beats, {
          v: v * 0.5,
          type: 'sawtooth',
          detune: [-6, 6],
          cut: 1100,
          attack: Math.min(0.9, beats * 0.4),
          release: 1.1,
        });
    },
    choir(t, notes, beats, v = 0.6) {
      for (const n of notes)
        voice(desk.choir, t, n, beats, {
          v: v * 0.6,
          type: 'sawtooth',
          detune: [-11, 0, 9],
          attack: 0.16,
          release: 0.5,
          vibrato: 14,
          formants: [
            [720, 7, 1],
            [1120, 8, 0.6],
            [2600, 10, 0.25],
          ],
        });
    },
    bass(t, midi, beats, v = 0.7) {
      tone(desk.bass, t, { f: hz(midi), type: 'triangle', cut: 620, a: 0.006, h: beats * 0.35, d: beats * 0.6, v });
      tone(desk.bass, t, { f: hz(midi), a: 0.006, h: beats * 0.3, d: beats * 0.5, v: v * 0.6 });
    },
    taiko(t, v = 0.8) {
      tone(desk.taiko, t, { f: 132, to: 54, glide: 0.11, a: 0.002, d: 0.55, v: v * 0.8 });
      noise(desk.taiko, t, { type: 'lowpass', f: 900, to: 180, q: 0.6, a: 0.001, d: 0.1, v: v * 0.55 });
    },
    shime(t, v = 0.4) {
      tone(desk.small, t, { f: 470, to: 395, a: 0.001, d: 0.09, v: v * 0.5, type: 'triangle' });
      noise(desk.small, t, { f: 2300, q: 1.1, a: 0.001, d: 0.07, v: v * 0.6 });
    },
    wood(t, v = 0.4) {
      tone(desk.small, t, { f: 1980, a: 0.001, d: 0.045, v: v * 0.55 });
      tone(desk.small, t, { f: 2890, a: 0.001, d: 0.03, v: v * 0.3 });
    },
    roll(t, seconds, v = 0.7) {
      const n = Math.max(4, Math.round(seconds * 14));
      for (let i = 0; i < n; i++) this.taiko(t + (i / n) * seconds, v * (0.25 + (0.75 * i) / n));
    },
  };
}
