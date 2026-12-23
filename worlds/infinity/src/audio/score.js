// The music as plain data. One theme for both skies: melodies are written as steps of a five-note scale,
// and turning the sky swaps the scale underneath. Same tune, other world.
//
// Notation: "step:beats", steps count upwards from D4 (0 = D4, 5 = D5, -1 = the note below D4), "r" is a rest,
// "|" ends a bar of four beats.

export const SCALES = {
  sonne: [0, 2, 4, 7, 9], // D E F# A B, bright and open
  mond: [0, 1, 5, 7, 8], // D Eb G A Bb, the miyako-bushi scale
};
export const ROOT = 62; // D4 as a MIDI number

// Chords as semitones above D; the first number is the bass.
export const CHORDS = {
  sonne: { I: [0, 7, 16, 21], VI: [-3, 9, 14, 18], IV: [-7, 9, 14, 18], V: [-5, 9, 14, 19], III: [-8, 9, 16, 21] },
  mond: { I: [0, 7, 12, 15], VI: [-4, 8, 12, 17], IV: [-7, 7, 12, 15], V: [-11, 8, 13, 17], III: [-7, 7, 10, 15] },
};

const THEME_A = `3:1 4:.5 5:1.5 6:1 | 7:2 6:.5 5:.5 4:1 | 5:1.5 6:.5 5:1 4:1 | 3:3 r:1 |
  3:1 4:.5 5:1.5 6:1 | 7:1 8:2 7:1 | 6:1.5 5:.5 4:1 5:1 | 6:1 5:3`;
const THEME_B = `9:1.5 8:.5 7:1 5:1 | 6:1.5 7:.5 8:2 | 8:1 7:1 6:1 7:1 | 5:1 7:3 |
  4:1 5:1 6:1 7:1 | 8:1.5 9:.5 8:1 6:1 | 7:1.5 6:.5 5:2 | 5:3 r:1`;
const CALM = `r:4 | 5:1 6:1 7:2 | r:4 | 4:1 5:3 | r:4 | 7:1 8:1 7:2 | r:2 6:1 5:1 | 3:4`;
const RIFF = `5:.5 5:.5 3:.5 5:.5 6:.5 5:.5 4:.5 3:.5 | 5:.5 5:.5 3:.5 5:.5 7:.5 6:.5 5:.5 4:.5 |
  4:.5 4:.5 2:.5 4:.5 5:.5 4:.5 3:.5 2:.5 | 3:.5 3:.5 4:.5 5:.5 6:1 5:1`;
const DOOM = `0:.5 r:.5 0:.5 1:.5 r:.5 0:.5 -1:1 | 0:.5 r:.5 0:.5 3:.5 r:.5 1:.5 0:1 |
  0:.5 r:.5 0:.5 1:.5 r:.5 0:.5 -1:1 | 4:.5 3:.5 1:.5 0:.5 -1:1 -2:1`;

const A = ['I', 'VI', 'IV', 'V', 'I', 'III', 'IV', 'V'];
const B = ['IV', 'V', 'III', 'VI', 'IV', 'V', 'I', 'I'];

/** Reads the notation above into [{ at, step, beats }], one entry per note; "at" is in beats. */
export function readMelody(text) {
  let at = 0;
  return text
    .replaceAll('|', ' ')
    .trim()
    .split(/\s+/)
    .flatMap((word) => {
      const [step, beats] = word.split(':'),
        note = { at, step: Number(step), beats: Number(beats) };
      at += note.beats;
      return step === 'r' ? [] : [note];
    });
}
/** Length of every bar in beats, for the tests. */
export const barsOf = (text) =>
  text.split('|').map((bar) =>
    bar
      .trim()
      .split(/\s+/)
      .reduce((sum, word) => sum + Number(word.split(':')[1]), 0),
  );
export const MELODIES = { THEME_A, THEME_B, CALM, RIFF, DOOM };

/**
 * A cue is one piece of music. chords: one per bar. parts: who plays which melody, from which bar on.
 * drums: sixteenth steps of a bar per instrument. layers named in "when" only sound while that is true.
 */
export const CUES = {
  title: {
    tempo: 72,
    level: 0.62,
    chords: [...A, ...B],
    parts: [
      { play: 'flute', melody: THEME_A, bar: 0, vel: 0.8 },
      { play: 'flute', melody: THEME_B, bar: 8, vel: 0.8 },
    ],
    pad: 0.9,
    koto: 'rolling',
    drums: { taiko: { steps: [0], every: 4, vel: 0.35 } },
  },
  wander: {
    tempo: 88,
    level: 1.5,
    chords: [...A, ...B, ...A, ...B],
    parts: [
      { play: 'koto', melody: CALM, bar: 0, vel: 0.75 },
      { play: 'koto', melody: CALM, bar: 8, vel: 0.65 },
      { play: 'flute', melody: THEME_A, bar: 16, vel: 0.62 },
      { play: 'flute', melody: THEME_B, bar: 24, vel: 0.62 },
    ],
    pad: 0.55,
    koto: 'sparse',
    drums: {
      shime: { steps: [0, 3, 6, 8, 11, 14], vel: 0.3, when: 'fast' },
      taiko: { steps: [0, 10], vel: 0.4, when: 'fast' },
      wood: { steps: [4, 12], vel: 0.25, when: 'fast' },
    },
  },
  village: {
    tempo: 104,
    level: 0.8,
    chords: [...A, ...B],
    parts: [
      { play: 'shamisen', melody: THEME_A, bar: 0, vel: 0.5 },
      { play: 'flute', melody: THEME_B, bar: 8, vel: 0.5 },
    ],
    pad: 0.25,
    koto: 'bounce',
    bass: 'walk',
    drums: { wood: { steps: [0, 6, 8, 14], vel: 0.28 }, shime: { steps: [4, 12], vel: 0.22 } },
  },
  race: {
    tempo: 142,
    level: 0.78,
    chords: [...A, ...B],
    parts: [
      { play: 'shamisen', melody: RIFF, bar: 0, vel: 0.55 },
      { play: 'shamisen', melody: RIFF, bar: 4, vel: 0.55 },
      { play: 'flute', melody: THEME_B, bar: 8, vel: 0.8 },
    ],
    bass: 'drive',
    koto: 'off',
    drums: {
      taiko: { steps: [0, 6, 10], vel: 0.6 },
      shime: { steps: [2, 4, 6, 10, 12, 14, 15], vel: 0.35 },
      wood: { steps: [4, 12], vel: 0.4 },
    },
  },
  fight: {
    tempo: 148,
    level: 0.8,
    chords: ['I', 'I', 'IV', 'V', 'I', 'I', 'VI', 'V', ...B],
    parts: [
      { play: 'shamisen', melody: RIFF, bar: 0, vel: 0.62 },
      { play: 'shamisen', melody: RIFF, bar: 4, vel: 0.62 },
      { play: 'strings', melody: THEME_B, bar: 8, vel: 0.62 },
    ],
    bass: 'drive',
    koto: 'off',
    drums: {
      taiko: { steps: [0, 3, 6, 8, 11, 14], vel: 0.8 },
      shime: { steps: [2, 4, 5, 7, 10, 12, 13, 15], vel: 0.4 },
      wood: { steps: [4, 12], vel: 0.5 },
    },
  },
  boss: {
    tempo: 160,
    level: 0.68,
    dark: true,
    chords: ['I', 'I', 'I', 'V', 'I', 'I', 'VI', 'V', 'IV', 'V', 'III', 'VI', 'IV', 'V', 'I', 'V'],
    parts: [
      { play: 'low', melody: DOOM, bar: 0, vel: 0.8 },
      { play: 'low', melody: DOOM, bar: 4, vel: 0.8 },
      { play: 'strings', melody: THEME_B, bar: 8, vel: 0.7 },
    ],
    choir: 0.8,
    bass: 'drive',
    koto: 'off',
    drums: {
      taiko: { steps: [0, 2, 3, 6, 8, 10, 11, 14], vel: 1 },
      shime: { steps: [1, 4, 5, 7, 9, 12, 13, 15], vel: 0.42 },
      wood: { steps: [4, 12], vel: 0.45 },
    },
  },
  story: {
    tempo: 66,
    level: 1.25,
    chords: ['VI', 'IV', 'I', 'V', 'VI', 'III', 'IV', 'V'],
    parts: [{ play: 'koto', melody: CALM, bar: 0, vel: 0.6 }],
    pad: 0.7,
    koto: 'off',
    drums: {},
  },
  ending: {
    tempo: 84,
    level: 0.55,
    chords: [...A, ...B],
    parts: [
      { play: 'flute', melody: THEME_A, bar: 0, vel: 0.85 },
      { play: 'strings', melody: THEME_B, bar: 8, vel: 0.5 },
      { play: 'flute', melody: THEME_B, bar: 8, vel: 0.7 },
    ],
    pad: 1,
    koto: 'rolling',
    bass: 'walk',
    drums: { taiko: { steps: [0], every: 2, vel: 0.5 }, shime: { steps: [8], vel: 0.2 } },
  },
};

/** MIDI number of a scale step under the given sky. */
export function noteOf(step, side) {
  const scale = SCALES[side],
    n = scale.length;
  return ROOT + 12 * Math.floor(step / n) + scale[((step % n) + n) % n];
}
