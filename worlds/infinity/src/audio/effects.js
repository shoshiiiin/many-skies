// Every sound effect of the game, grouped by what causes it. Each entry gets the time, a place in the mix and
// options. Sounds with a position in the world get quieter with distance and move from ear to ear.

/** Notes of the little signals, so that even a menu click fits the music (D, E, F sharp, A, B). */
const D5 = 587.3,
  E5 = 659.3,
  FS5 = 740,
  A5 = 880,
  B5 = 987.8,
  D6 = 1174.7;
const GROUND = {
  grass: { f: 850, q: 0.7, d: 0.075, v: 0.09, body: 0 },
  earth: { f: 520, q: 0.8, d: 0.07, v: 0.1, body: 0.05 },
  stone: { f: 1500, q: 1.3, d: 0.045, v: 0.085, body: 0.045 },
  wood: { f: 700, q: 2.2, d: 0.06, v: 0.1, body: 0.13 },
  roof: { f: 1100, q: 2.6, d: 0.055, v: 0.1, body: 0.1 },
  water: { f: 1300, q: 0.9, d: 0.16, v: 0.13, body: 0 },
};
const VOICES = { ich: 400, jun: 300, oda: 215, pim: 610, vesper: 345, russ: 250, kiesel: 760, haru: 180, niemand: 160 };

export function createEffects({ tone, noise }) {
  const chime = (o, t, notes, { gap = 0.07, v = 0.12, d = 0.6, type = 'sine' } = {}) =>
    notes.forEach((f, i) => {
      tone(o, t + i * gap, { f, type, a: 0.004, d, v });
      tone(o, t + i * gap, { f: f * 2.01, a: 0.003, d: d * 0.4, v: v * 0.25 });
    });
  const bell = (o, t, f, v, d) =>
    [1, 2.01, 2.99, 4.2].forEach((m, i) => tone(o, t, { f: f * m, a: 0.003, d: d / (1 + i * 0.6), v: v / (i + 1) }));
  const whoosh = (o, t, { from = 400, to = 1800, d = 0.25, v = 0.2, q = 1.1 }) => {
    noise(o, t, { f: from, to, q, a: d * 0.35, d: d * 0.65, v });
    noise(o, t, { f: from * 0.5, to: to * 0.4, q: 0.7, a: d * 0.3, d: d * 0.7, v: v * 0.6 });
  };
  const thump = (o, t, { f = 120, to = 48, d = 0.18, v = 0.4 }) =>
    tone(o, t, { f, to, glide: d * 0.4, a: 0.002, d, v });
  const crackle = (o, t, { n = 6, span = 0.3, f = 3200, v = 0.12 }) => {
    for (let i = 0; i < n; i++)
      noise(o, t + Math.random() * span, {
        f: f * (0.6 + Math.random()),
        q: 3,
        a: 0.001,
        d: 0.02 + Math.random() * 0.03,
        v,
      });
  };

  return {
    /* Moving */
    step(o, t, { ground = 'grass', speed = 8, left = false }) {
      const g = GROUND[ground] ?? GROUND.grass,
        push = 0.7 + Math.min(1, speed / 16) * 0.6,
        vary = 0.88 + Math.random() * 0.24;
      noise(o, t, { f: g.f * vary * (left ? 0.94 : 1.06), q: g.q, a: 0.003, d: g.d, v: g.v * push });
      if (g.body) tone(o, t, { f: 190 * vary, to: 110, a: 0.001, d: 0.05, v: g.body * push });
      if (ground === 'water') tone(o, t + 0.02, { f: 420 * vary, to: 900, a: 0.004, d: 0.07, v: 0.04 });
    },
    jump(o, t) {
      whoosh(o, t, { from: 500, to: 1300, d: 0.2, v: 0.13 });
      noise(o, t, { f: 600, q: 0.8, a: 0.002, d: 0.06, v: 0.14 });
    },
    jumpAgain(o, t) {
      whoosh(o, t, { from: 900, to: 2600, d: 0.24, v: 0.16 });
      tone(o, t, { f: A5 / 2, to: A5, a: 0.01, d: 0.18, v: 0.06 });
    },
    wallJump(o, t) {
      thump(o, t, { f: 210, to: 90, d: 0.08, v: 0.2 });
      whoosh(o, t, { from: 700, to: 1900, d: 0.2, v: 0.14 });
    },
    land(o, t, { ground = 'grass', force = 0.5 }) {
      const g = GROUND[ground] ?? GROUND.grass;
      thump(o, t, { f: 110, to: 45, d: 0.12 + force * 0.12, v: 0.12 + force * 0.3 });
      noise(o, t, { f: g.f * 0.8, q: g.q * 0.7, a: 0.002, d: 0.08 + force * 0.12, v: 0.1 + force * 0.16 });
      if (force > 0.7) crackle(o, t + 0.02, { n: 5, span: 0.18, f: 900, v: 0.08 });
    },
    splash(o, t, { force = 0.6 }) {
      noise(o, t, { f: 900, to: 2600, q: 0.6, a: 0.008, d: 0.45, v: 0.16 + force * 0.2 });
      thump(o, t, { f: 90, to: 40, d: 0.2, v: 0.2 * force });
      for (let i = 0; i < 6; i++)
        tone(o, t + 0.1 + Math.random() * 0.35, { f: 500 + Math.random() * 900, to: 1500, a: 0.003, d: 0.05, v: 0.03 });
    },
    dash(o, t) {
      whoosh(o, t, { from: 2600, to: 500, d: 0.26, v: 0.26, q: 0.8 });
      thump(o, t, { f: 150, to: 60, d: 0.1, v: 0.14 });
    },
    glideOpen(o, t) {
      noise(o, t, { f: 420, to: 1100, q: 0.9, a: 0.01, d: 0.12, v: 0.36 });
      noise(o, t + 0.07, { f: 700, to: 300, q: 0.7, a: 0.01, d: 0.22, v: 0.22 });
      crackle(o, t, { n: 4, span: 0.1, f: 1500, v: 0.08 });
    },
    glideClose(o, t) {
      noise(o, t, { f: 900, to: 350, q: 0.9, a: 0.004, d: 0.14, v: 0.2 });
    },
    updraft(o, t) {
      whoosh(o, t, { from: 250, to: 1500, d: 0.9, v: 0.24, q: 0.7 });
      tone(o, t, { f: 180, to: 420, a: 0.15, d: 0.6, v: 0.06 });
    },

    /* Fighting */
    swing(o, t, { combo = 0, heavy = false }) {
      const k = 1 + combo * 0.18;
      whoosh(o, t, { from: 900 * k, to: 3400 * k, d: heavy ? 0.24 : 0.15, v: heavy ? 0.24 : 0.16, q: 1.6 });
    },
    hitBody(o, t, { heavy = false }) {
      thump(o, t, { f: heavy ? 190 : 230, to: heavy ? 48 : 70, d: heavy ? 0.28 : 0.15, v: heavy ? 0.6 : 0.42 });
      noise(o, t, { f: 1700, to: 500, q: 0.8, a: 0.001, d: heavy ? 0.14 : 0.08, v: heavy ? 0.42 : 0.3 });
      noise(o, t, { f: 5200, q: 1.2, a: 0.001, d: 0.03, v: 0.16 });
    },
    hitMind(o, t, { heavy = false }) {
      const f = heavy ? 740 : 1108;
      tone(o, t, {
        f,
        to: f * 0.985,
        a: 0.001,
        d: heavy ? 0.7 : 0.4,
        v: 0.15,
        fm: { ratio: 2.41, depth: 1.3, d: 0.12 },
      });
      tone(o, t, { f: f * 1.5, a: 0.001, d: 0.22, v: 0.07 });
      noise(o, t, { f: 6400, q: 1.5, a: 0.001, d: 0.06, v: 0.12 });
      thump(o, t, { f: 160, to: 70, d: 0.1, v: 0.2 });
    },
    finish(o, t) {
      thump(o, t, { f: 170, to: 34, d: 0.55, v: 0.7 });
      noise(o, t, { f: 2600, to: 200, q: 0.6, a: 0.001, d: 0.4, v: 0.36 });
      bell(o, t + 0.02, 311, 0.09, 1.2);
    },
    hurt(o, t) {
      thump(o, t, { f: 150, to: 40, d: 0.26, v: 0.6 });
      noise(o, t, { type: 'lowpass', f: 1400, to: 200, q: 0.8, a: 0.001, d: 0.2, v: 0.36 });
      tone(o, t, { f: 233, to: 155, type: 'sawtooth', cut: 900, a: 0.004, d: 0.2, v: 0.1 });
    },
    counter(o, t) {
      tone(o, t, { f: 1480, a: 0.001, d: 0.8, v: 0.17, fm: { ratio: 1.41, depth: 2.2, d: 0.2 } });
      noise(o, t, { f: 7000, q: 0.8, a: 0.001, d: 0.12, v: 0.22 });
      thump(o, t, { f: 220, to: 60, d: 0.2, v: 0.4 });
    },
    down(o, t) {
      thump(o, t, { f: 110, to: 28, d: 0.9, v: 0.6 });
      [311, 293.7, 233, 146.8].forEach((f, i) =>
        tone(o, t + i * 0.22, { f, type: 'triangle', cut: 1200, a: 0.03, d: 0.7, v: 0.12 }),
      );
    },
    crane(o, t) {
      noise(o, t, { f: 2400, to: 4200, q: 2.4, a: 0.006, d: 0.12, v: 0.15 });
      crackle(o, t, { n: 3, span: 0.08, f: 3600, v: 0.06 });
    },
    warn(o, t, { mind = false }) {
      const f = mind ? 932 : 622;
      tone(o, t, { f, to: f * 1.06, type: mind ? 'sine' : 'triangle', a: 0.02, d: 0.28, v: 0.09 });
      noise(o, t, { f: 2800, to: 5200, q: 4, a: 0.12, d: 0.14, v: 0.05 });
    },
    foeSwing(o, t) {
      whoosh(o, t, { from: 500, to: 1700, d: 0.22, v: 0.24, q: 1.2 });
    },
    foeLeap(o, t) {
      whoosh(o, t, { from: 300, to: 1100, d: 0.4, v: 0.2, q: 0.8 });
    },
    foeSlam(o, t) {
      thump(o, t, { f: 120, to: 32, d: 0.5, v: 0.75 });
      noise(o, t, { type: 'lowpass', f: 1500, to: 120, q: 0.7, a: 0.002, d: 0.45, v: 0.5 });
      crackle(o, t + 0.04, { n: 8, span: 0.35, f: 800, v: 0.12 });
    },
    foeShot(o, t) {
      tone(o, t, { f: 520, to: 190, type: 'triangle', a: 0.004, d: 0.2, v: 0.14 });
      noise(o, t, { f: 900, to: 300, q: 1.6, a: 0.004, d: 0.18, v: 0.18 });
    },
    foeAppear(o, t) {
      noise(o, t, { f: 260, to: 1500, q: 1.8, a: 0.35, d: 0.3, v: 0.16 });
      tone(o, t, { f: 98, to: 147, type: 'sawtooth', cut: 420, a: 0.3, d: 0.35, v: 0.12 });
    },
    foeKneel(o, t) {
      thump(o, t, { f: 90, to: 44, d: 0.3, v: 0.36 });
      tone(o, t + 0.04, { f: 392, to: 294, a: 0.02, d: 0.7, v: 0.07 });
    },
    bossAppear(o, t) {
      thump(o, t, { f: 82, to: 27, d: 1.4, v: 0.8 });
      noise(o, t, { type: 'lowpass', f: 700, to: 90, q: 0.8, a: 0.01, d: 1.3, v: 0.4 });
      [146.8, 155.6, 220].forEach((f) =>
        tone(o, t, { f, type: 'sawtooth', cut: 700, a: 0.25, h: 0.3, d: 1.1, v: 0.09 }),
      );
      bell(o, t + 0.05, 155.6, 0.2, 2.8);
    },
    giveBack(o, t) {
      chime(o, t, [D5, FS5, A5, D6], { gap: 0.09, v: 0.12, d: 1.1 });
      noise(o, t, { f: 3000, to: 7000, q: 1, a: 0.3, d: 0.8, v: 0.05 });
    },
    devour(o, t) {
      tone(o, t, { f: 320, to: 52, type: 'sawtooth', cut: 800, a: 0.03, d: 0.8, v: 0.26 });
      noise(o, t, { f: 2600, to: 130, q: 1.3, a: 0.05, d: 0.8, v: 0.3 });
      thump(o, t + 0.5, { f: 80, to: 28, d: 0.6, v: 0.6 });
    },
    heal(o, t) {
      chime(o, t, [A5 / 2, D5, FS5], { gap: 0.06, v: 0.08, d: 0.8 });
    },

    /* The two skies and the own technique */
    turn(o, t, { side = 'mond' }) {
      const moon = side === 'mond';
      whoosh(o, t, { from: moon ? 2400 : 300, to: moon ? 260 : 3000, d: 0.7, v: 0.3, q: 0.7 });
      bell(o, t + 0.03, moon ? 293.7 : D5, 0.2, moon ? 2.6 : 1.8);
      tone(o, t, { f: moon ? 311.1 : FS5, a: 0.02, d: 1.2, v: 0.07 });
    },
    charge(o, t) {
      tone(o, t, { f: 110, to: 440, type: 'sawtooth', cut: 1500, a: 0.3, d: 0.25, v: 0.14 });
      noise(o, t, { f: 500, to: 4200, q: 1.6, a: 0.4, d: 0.15, v: 0.18 });
    },
    dragon(o, t) {
      thump(o, t, { f: 140, to: 30, d: 0.8, v: 0.8 });
      [70, 104, 141].forEach((f, i) =>
        tone(o, t + i * 0.02, {
          f,
          to: f * 0.7,
          type: 'sawtooth',
          cut: 1100,
          a: 0.05,
          h: 0.25,
          d: 0.8,
          v: 0.2,
          fm: { ratio: 0.31, depth: 0.5, d: 1 },
        }),
      );
      noise(o, t, { f: 700, to: 2400, q: 0.7, a: 0.06, d: 0.9, v: 0.42 });
      crackle(o, t + 0.1, { n: 16, span: 0.8, f: 3000, v: 0.12 });
    },

    /* Skills, by house */
    fire(o, t) {
      noise(o, t, { f: 500, to: 1900, q: 0.6, a: 0.05, h: 0.12, d: 0.6, v: 0.42 });
      thump(o, t, { f: 110, to: 46, d: 0.3, v: 0.36 });
      crackle(o, t, { n: 14, span: 0.7, f: 2600, v: 0.13 });
    },
    blackFire(o, t) {
      noise(o, t, { f: 1500, to: 220, q: 0.8, a: 0.03, h: 0.2, d: 0.9, v: 0.36 });
      tone(o, t, { f: 98, to: 73, type: 'sawtooth', cut: 500, a: 0.05, h: 0.2, d: 0.8, v: 0.22 });
      crackle(o, t, { n: 10, span: 0.9, f: 1300, v: 0.12 });
    },
    mirror(o, t) {
      tone(o, t, { f: 1245, to: 830, a: 0.003, d: 0.9, v: 0.12, fm: { ratio: 3.01, depth: 0.8, d: 0.6 } });
      tone(o, t + 0.05, { f: 622, to: 1245, a: 0.2, d: 0.5, v: 0.07 });
    },
    zap(o, t) {
      noise(o, t, { f: 5200, to: 900, q: 0.9, a: 0.001, d: 0.12, v: 0.36 });
      tone(o, t, { f: 1800, to: 130, type: 'square', cut: 4200, a: 0.001, d: 0.1, v: 0.12 });
      crackle(o, t + 0.02, { n: 5, span: 0.14, f: 5000, v: 0.12 });
    },
    thunder(o, t) {
      noise(o, t, { f: 6000, to: 700, q: 0.7, a: 0.001, d: 0.16, v: 0.5 });
      noise(o, t + 0.03, { type: 'lowpass', f: 900, to: 70, q: 0.7, a: 0.01, h: 0.15, d: 1.5, v: 0.62 });
      thump(o, t, { f: 100, to: 26, d: 1, v: 0.75 });
    },
    anchor(o, t) {
      tone(o, t, { f: 740, to: 1480, a: 0.003, d: 0.14, v: 0.12 });
      thump(o, t, { f: 260, to: 120, d: 0.08, v: 0.24 });
      noise(o, t, { f: 3200, q: 2, a: 0.002, d: 0.09, v: 0.14 });
    },
    shadow(o, t) {
      noise(o, t, { f: 420, to: 1400, q: 2.2, a: 0.12, d: 0.35, v: 0.24 });
      noise(o, t + 0.08, { f: 1400, to: 300, q: 2.2, a: 0.1, d: 0.4, v: 0.2 });
      tone(o, t, { f: 146.8, to: 138.6, type: 'triangle', a: 0.08, d: 0.6, v: 0.16 });
    },
    become(o, t) {
      tone(o, t, { f: 73.4, to: 293.7, type: 'sawtooth', cut: 1200, a: 0.25, d: 0.35, v: 0.2 });
      noise(o, t, { f: 300, to: 3600, q: 1.4, a: 0.3, d: 0.3, v: 0.26 });
      thump(o, t + 0.32, { f: 140, to: 36, d: 0.6, v: 0.6 });
      bell(o, t + 0.32, 440, 0.12, 1.6);
    },
    wind(o, t) {
      whoosh(o, t, { from: 350, to: 2600, d: 0.6, v: 0.36, q: 0.8 });
      tone(o, t, { f: 380, to: 950, a: 0.08, d: 0.4, v: 0.05 });
    },
    whirl(o, t) {
      for (let i = 0; i < 4; i++)
        whoosh(o, t + i * 0.16, { from: 420 + i * 120, to: 1900 + i * 250, d: 0.42, v: 0.24, q: 1.2 });
    },
    bloom(o, t) {
      chime(o, t, [D5 / 2, A5 / 2, D5, FS5, A5], { gap: 0.08, v: 0.1, d: 1.2 });
      noise(o, t, { f: 1800, to: 4600, q: 0.8, a: 0.4, d: 0.8, v: 0.06 });
    },
    roots(o, t) {
      for (let i = 0; i < 6; i++) {
        thump(o, t + i * 0.06, { f: 130 - i * 8, to: 58, d: 0.14, v: 0.32 });
        noise(o, t + i * 0.06, { f: 480 + i * 60, q: 2.6, a: 0.002, d: 0.1, v: 0.26 });
      }
    },
    giant(o, t) {
      [73.4, 110, 146.8, 220].forEach((f) =>
        tone(o, t, { f, type: 'sawtooth', cut: 900, a: 0.5, h: 0.5, d: 1.4, v: 0.12 }),
      );
      thump(o, t, { f: 70, to: 25, d: 1.6, v: 0.8 });
      bell(o, t + 0.1, 146.8, 0.2, 3);
    },
    giantFist(o, t) {
      thump(o, t, { f: 95, to: 26, d: 0.8, v: 0.85 });
      noise(o, t, { type: 'lowpass', f: 1100, to: 90, q: 0.7, a: 0.002, d: 0.6, v: 0.55 });
    },
    push(o, t) {
      thump(o, t, { f: 180, to: 30, d: 0.5, v: 0.6 });
      whoosh(o, t, { from: 1600, to: 240, d: 0.45, v: 0.34, q: 0.7 });
    },
    pull(o, t) {
      tone(o, t, { f: 60, to: 260, a: 0.35, d: 0.12, v: 0.4 });
      noise(o, t, { f: 240, to: 2400, q: 1.1, a: 0.4, d: 0.1, v: 0.3 });
    },
    voidStep(o, t) {
      tone(o, t, { f: 880, to: 110, a: 0.004, d: 0.22, v: 0.14 });
      tone(o, t + 0.13, { f: 110, to: 880, a: 0.1, d: 0.12, v: 0.1 });
      noise(o, t, { f: 3000, to: 400, q: 1.8, a: 0.004, d: 0.24, v: 0.18 });
    },
    starfall(o, t) {
      tone(o, t, { f: 2400, to: 220, glide: 0.9, a: 0.1, h: 0.6, d: 0.3, v: 0.1 });
      noise(o, t, { f: 4200, to: 500, q: 1.2, a: 0.5, h: 0.2, d: 0.3, v: 0.2 });
    },
    impact(o, t) {
      thump(o, t, { f: 110, to: 24, d: 1.3, v: 0.95 });
      noise(o, t, { type: 'lowpass', f: 2200, to: 70, q: 0.6, a: 0.002, d: 1.2, v: 0.65 });
      crackle(o, t + 0.05, { n: 14, span: 0.7, f: 1100, v: 0.14 });
    },

    /* The world */
    shrine(o, t) {
      bell(o, t, 293.7, 0.26, 3.4);
      chime(o, t + 0.15, [D5, A5, D6], { gap: 0.13, v: 0.08, d: 1.5 });
    },
    pickup(o, t) {
      chime(o, t, [A5, D6], { gap: 0.07, v: 0.1, d: 0.5 });
    },
    chest(o, t) {
      thump(o, t, { f: 200, to: 90, d: 0.1, v: 0.3 });
      noise(o, t + 0.02, { f: 420, to: 900, q: 5, a: 0.08, d: 0.22, v: 0.16 });
      chime(o, t + 0.24, [D5, FS5, A5, D6], { gap: 0.06, v: 0.1, d: 0.9 });
    },
    drop(o, t, { rarity = 0 }) {
      chime(o, t, [D5, FS5, A5, D6, FS5 * 2].slice(0, 2 + rarity), { gap: 0.06, v: 0.09, d: 0.5 + rarity * 0.25 });
      if (rarity > 2) bell(o, t, D5, 0.12, 2.4);
    },
    level(o, t) {
      chime(o, t, [D5, FS5, A5], { gap: 0.1, v: 0.12, d: 0.5, type: 'triangle' });
      chime(o, t + 0.32, [D5, FS5, A5, D6], { gap: 0, v: 0.1, d: 1.6 });
      bell(o, t + 0.32, D5 / 2, 0.16, 2.4);
    },
    riftOpen(o, t) {
      tone(o, t, { f: 49, to: 98, type: 'sawtooth', cut: 420, a: 0.7, h: 0.3, d: 1.2, v: 0.34 });
      noise(o, t, { f: 200, to: 2600, q: 1.1, a: 0.8, d: 1, v: 0.34 });
      thump(o, t + 0.75, { f: 90, to: 25, d: 1.3, v: 0.8 });
      [311, 440].forEach((f) => tone(o, t + 0.75, { f, to: f * 0.94, a: 0.05, d: 1.4, v: 0.06 }));
    },
    riftClose(o, t) {
      noise(o, t, { f: 3000, to: 160, q: 1, a: 0.02, d: 1, v: 0.34 });
      thump(o, t + 0.5, { f: 120, to: 30, d: 0.9, v: 0.7 });
      chime(o, t + 0.7, [D5, A5, D6, FS5 * 2], { gap: 0.12, v: 0.1, d: 1.8 });
    },
    ring(o, t, { n = 0 }) {
      tone(o, t, { f: [D5, E5, FS5, A5, B5, D6][n % 6], a: 0.003, d: 0.4, v: 0.16 });
      noise(o, t, { f: 5200, q: 1.5, a: 0.002, d: 0.08, v: 0.08 });
    },
    place(o, t) {
      tone(o, t, { f: D5 / 2, a: 0.15, h: 0.2, d: 1.5, v: 0.09 });
      tone(o, t + 0.12, { f: A5 / 2, a: 0.15, h: 0.2, d: 1.5, v: 0.07 });
    },
    chapter(o, t) {
      thump(o, t, { f: 120, to: 44, d: 0.7, v: 0.5 });
      thump(o, t + 0.32, { f: 120, to: 44, d: 0.9, v: 0.6 });
      bell(o, t + 0.32, 220, 0.14, 2.8);
    },

    /* Talking and menus */
    talk(o, t, { who = 'ich' }) {
      const f = VOICES[who] ?? 320,
        n = 3 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++)
        tone(o, t + i * 0.075, {
          f: f * (0.9 + Math.random() * 0.25),
          type: 'triangle',
          cut: f * 5,
          a: 0.006,
          d: 0.055,
          v: 0.09,
        });
    },
    question(o, t) {
      tone(o, t, { f: D5, a: 0.01, d: 0.7, v: 0.09 });
      tone(o, t + 0.12, { f: E5, a: 0.01, d: 0.9, v: 0.09 });
    },
    hover(o, t) {
      tone(o, t, { f: 1760, a: 0.002, d: 0.035, v: 0.022 });
    },
    press(o, t) {
      tone(o, t, { f: A5, to: D6, glide: 0.04, a: 0.002, d: 0.12, v: 0.07 });
      noise(o, t, { f: 3000, q: 1.5, a: 0.001, d: 0.02, v: 0.05 });
    },
    open(o, t) {
      noise(o, t, { f: 700, to: 2800, q: 0.9, a: 0.05, d: 0.16, v: 0.07 });
      tone(o, t, { f: D5, to: A5, glide: 0.1, a: 0.01, d: 0.25, v: 0.06 });
    },
    close(o, t) {
      noise(o, t, { f: 2600, to: 700, q: 0.9, a: 0.02, d: 0.16, v: 0.06 });
      tone(o, t, { f: A5, to: D5, glide: 0.1, a: 0.006, d: 0.2, v: 0.05 });
    },
    learn(o, t) {
      chime(o, t, [D5, A5, D6], { gap: 0.05, v: 0.1, d: 0.8 });
      whoosh(o, t, { from: 600, to: 3000, d: 0.3, v: 0.09 });
    },
    equip(o, t) {
      noise(o, t, { f: 1500, q: 2.4, a: 0.002, d: 0.07, v: 0.16 });
      tone(o, t + 0.03, { f: 1320, a: 0.002, d: 0.16, v: 0.07, fm: { ratio: 1.7, depth: 0.7, d: 0.08 } });
    },
    refuse(o, t) {
      tone(o, t, { f: 233, to: 208, type: 'triangle', cut: 900, a: 0.004, d: 0.13, v: 0.13 });
      tone(o, t + 0.09, { f: 208, to: 185, type: 'triangle', cut: 900, a: 0.004, d: 0.15, v: 0.13 });
    },
    laugh(o, t) {
      [0, 0.09, 0.18].forEach((d) =>
        tone(o, t + d, { f: 1300, to: 910, type: 'square', cut: 3200, a: 0.004, d: 0.06, v: 0.05 }),
      );
    },
  };
}

/** Bus, room and minimum gap in seconds between two of the same sound. Everything else uses DEFAULT. */
export const DEFAULT = { bus: 'effects', wet: 0.16, gap: 0.035 };
export const ROUTES = {
  step: { wet: 0.05, gap: 0.06 },
  hover: { wet: 0, gap: 0.05 },
  press: { wet: 0.04 },
  open: { wet: 0.08 },
  close: { wet: 0.08 },
  talk: { wet: 0.06, gap: 0.12 },
  turn: { wet: 0.5 },
  shrine: { wet: 0.6 },
  dragon: { wet: 0.35 },
  thunder: { wet: 0.4 },
  impact: { wet: 0.4 },
  giant: { wet: 0.4 },
  bossAppear: { wet: 0.5 },
  riftOpen: { wet: 0.5 },
  riftClose: { wet: 0.5 },
  chapter: { wet: 0.5 },
  level: { wet: 0.4 },
  warn: { gap: 0.12 },
  heal: { gap: 0.6, wet: 0.3 },
  foeAppear: { gap: 0.25 },
  foeShot: { gap: 0.09 },
  foeSlam: { gap: 0.09 },
  crane: { gap: 0.06 },
  hitBody: { gap: 0.045 },
  hitMind: { gap: 0.045 },
};

/** How loud each effect is in the mix. Measured, not guessed: quiet by nature gets more, loud gets less. */
export const LEVELS = {
  step: 4.79,
  jump: 1.76,
  jumpAgain: 1.41,
  wallJump: 1.86,
  land: 1.48,
  splash: 1.84,
  dash: 1.29,
  glideOpen: 2.16,
  glideClose: 3.51,
  updraft: 1.84,
  swing: 2.43,
  hitBody: 1.97,
  hitMind: 2.14,
  finish: 1.06,
  hurt: 1.6,
  counter: 1.78,
  down: 1.08,
  crane: 4.57,
  warn: 2.63,
  foeSwing: 1.93,
  foeLeap: 1.97,
  foeSlam: 1.17,
  foeShot: 2.82,
  foeAppear: 1.41,
  foeKneel: 1.58,
  bossAppear: 0.79,
  giveBack: 0.94,
  devour: 0.74,
  heal: 1.08,
  turn: 0.85,
  charge: 1.26,
  dragon: 0.79,
  fire: 1.43,
  blackFire: 0.77,
  mirror: 2.07,
  zap: 2.32,
  thunder: 0.86,
  anchor: 1.6,
  shadow: 1.45,
  become: 0.59,
  wind: 1.7,
  whirl: 2.21,
  bloom: 0.89,
  roots: 0.89,
  giant: 0.68,
  giantFist: 0.98,
  push: 1.43,
  pull: 0.73,
  voidStep: 1.8,
  starfall: 1.1,
  impact: 0.89,
  shrine: 0.74,
  pickup: 1.15,
  chest: 0.92,
  drop: 1.41,
  level: 0.5,
  riftOpen: 0.6,
  riftClose: 0.65,
  ring: 2.88,
  place: 0.72,
  chapter: 0.48,
  talk: 0.93,
  question: 1.06,
  hover: 2.79,
  press: 2.69,
  open: 1.78,
  close: 1.95,
  learn: 0.83,
  equip: 2.4,
  refuse: 0.93,
  laugh: 1.91,
};
