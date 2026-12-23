// Plays the score. It looks a little ahead, so notes stay in time even when a frame is late.
import { CHORDS, CUES, ROOT, noteOf, readMelody } from './score.js';

const AHEAD = 0.22;
const KOTO = {
  rolling: [0, 1, 2, 3, 2, 1, 2, 3],
  sparse: [0, null, 2, null, 3, null, 1, null],
  bounce: [null, 1, null, 2, null, 3, null, 2],
};
const BASS = {
  walk: [
    [0, 0, 1.2],
    [2, 7, 0.9],
    [3.5, 0, 0.4],
  ],
  drive: Array.from({ length: 8 }, (_, i) => [i / 2, i === 3 || i === 6 ? 12 : 0, 0.4]),
};
const cues = Object.fromEntries(
  Object.entries(CUES).map(([name, cue]) => [
    name,
    { ...cue, parts: cue.parts.map((p) => ({ ...p, notes: readMelody(p.melody) })) },
  ]),
);

export function createMusic(engine, play) {
  const { ctx } = engine;
  let cue = null,
    name = null,
    wish = null,
    step = 0,
    next = 0,
    side = 'sonne',
    fast = 0;

  function begin(to, t) {
    name = to;
    cue = to ? cues[to] : null;
    step = 0;
    next = t;
    if (cue) engine.trim('music', cue.level ?? 1, t);
  }
  /** One sixteenth of the current piece. */
  function sixteenth(t) {
    const beat = 60 / cue.tempo,
      bar = Math.floor(step / 16) % cue.chords.length,
      in16 = step % 16,
      sky = cue.dark ? 'mond' : side,
      chord = CHORDS[sky][cue.chords[bar]],
      at = bar * 4 + in16 / 4;
    for (const part of cue.parts)
      for (const note of part.notes)
        if (Math.abs(part.bar * 4 + note.at - at) < 0.01) {
          const midi = noteOf(note.step, sky);
          play[part.play](
            t,
            midi,
            part.play === 'koto' || part.play === 'shamisen' ? part.vel : note.beats * beat,
            part.vel,
          );
        }
    if (in16 === 0) {
      const upper = chord.slice(1).map((n) => ROOT - 12 + n);
      if (cue.pad) play.pad(t, upper, beat * 4, cue.pad);
      if (cue.choir && bar >= 4) play.choir(t, upper, beat * 4, cue.choir);
    }
    const pattern = KOTO[cue.koto];
    if (pattern && in16 % 2 === 0) {
      const pick = pattern[in16 / 2];
      if (pick !== null) play.koto(t, ROOT + (pick ? chord[pick] - 12 : chord[0]), 0.34 - (in16 % 4) * 0.04);
    }
    for (const [when, up, length] of BASS[cue.bass] ?? [])
      if (Math.abs(when * 4 - in16) < 0.01) play.bass(t, ROOT - 24 + chord[0] + up, length * beat, 0.7);
    for (const [drum, d] of Object.entries(cue.drums)) {
      if (!d.steps.includes(in16) || (d.every && bar % d.every)) continue;
      const level = d.when === 'fast' ? d.vel * fast : d.vel;
      if (level > 0.03) play[drum](t, level * (in16 === 0 ? 1 : 0.82));
    }
    step++;
  }
  return {
    get playing() {
      return name;
    },
    /** Which piece should play; it changes on the next beat, into a fight with a drum roll. */
    want(to) {
      wish = to;
    },
    sky(to) {
      side = to;
    },
    update(dt, speed) {
      fast += (Math.min(1, Math.max(0, (speed - 7) / 7)) - fast) * Math.min(1, dt * 0.8);
      const now = ctx.currentTime;
      if (!cue && wish) begin(wish, now + 0.08);
      if (cue && next < now - 0.4) next = now + 0.05; // the tab was asleep
      while (cue && next < now + AHEAD) {
        if (wish !== name && step % 4 === 0) {
          const beat = 60 / (cues[wish]?.tempo ?? cue.tempo);
          if (wish === 'fight' || wish === 'boss') {
            play.roll(next, beat * 2, 0.8);
            begin(wish, next + beat * 2);
          } else begin(wish, next + (name === 'fight' || name === 'boss' ? 1.6 : 0));
          if (!cue) return;
          continue;
        }
        sixteenth(next);
        next += 60 / cue.tempo / 4;
      }
    },
  };
}
