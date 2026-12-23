// The trailer, shot by shot. "bars" is the length in bars of the music, so every cut lands on a beat.
// setup() runs without the camera, frame(t, u, beat) before every picture: t in seconds, u from 0 to 1, beat counts up.
// Both run inside the page. Helpers: shot(), words(), once(), ease() from record.mjs, the rest from src/dev/island.js.

const VILLAGE = `
  window.roof = async () => {
    await at(306, 321, -2.4, 0.1, 17.5);
    G.S.yaw = -2.4;
    await run(30);
  };`;

export const SCENES = {
  // --- Quiet: one roof, one sky
  roof: {
    bars: 2,
    setup: `async () => { ${VILLAGE} await roof(); }`,
    frame: (t, u) => {
      const k = ease(u);
      shot([323 - 13 * k, 24.5 - 6.4 * k, 342 - 17.4 * k], [271, 20 + 1.6 * k, 299.6], 56 - 8 * k);
      words('Most worlds have one sky.', t, 0.5, 3.3);
    },
  },
  shadows: {
    bars: 2,
    setup: async () => {
      await at(52, 779, 0.87, 0.1);
      await run(20);
    },
    frame: (t, u) => {
      const { x, y, z } = S.pos,
        a = S.yaw - 0.1 + u * 0.5;
      shot([x + Math.sin(a) * 4.2, y + 5.2 - u, z + Math.cos(a) * 4.2], [x + 0.9, y + 0.4, z + 0.2], 48);
      words('You cast two shadows.', t, 0.3, 3.2);
    },
  },
  face: {
    bars: 2,
    setup: `async () => { ${VILLAGE} await roof(); }`,
    frame: (t, u) => {
      const { x, y, z } = S.pos,
        a = S.yaw + 0.5 - u * 0.35,
        d = 2.5 - 0.9 * ease(u);
      shot([x + Math.sin(a) * d, y + 1.25, z + Math.cos(a) * d], [x, y + 1.42, z], 34);
    },
  },
  // --- The drop: the sky turns
  turn: {
    bars: 2,
    setup: `async () => { ${VILLAGE} await roof(); }`,
    frame: (t, u) => {
      once('turn', () => G.act('turn'));
      const k = 1 - (1 - u) ** 3;
      shot(
        [310 + 3.4 * k, 18 + 1.1 * k, 324.6 + 4.6 * k],
        [271, 21.6 + 2.4 * k, 300],
        48 + 8 * k,
        0.35 * Math.exp(-t * 5),
      );
      bigTitle('INFINITY', t, 0.12, 9);
    },
  },
  // --- Movement
  run: {
    bars: 2,
    setup: async () => {
      await at(330, 398, Math.PI, 0.05);
      await run(60, { x: 0, y: 1 });
    },
    frame: (t, u) => {
      G.input.s.override = { x: Math.sin(t * 1.4) * 0.12, y: 1 };
      if (t > 0.9) once('jump', () => G.act('jump'));
      if (t > 2.3) once('dash', () => G.act('dash'));
      const { x, y, z } = S.pos,
        a = S.yaw + 0.62 - u * 1.1;
      shot([x + Math.sin(a) * 4.4, y + 0.55 + u * 0.7, z + Math.cos(a) * 4.4], [x, y + 1.15, z], 62);
    },
  },
  glide: {
    bars: 3,
    setup: async () => {
      G.act('turn');
      await run(120);
      await at(50, 742, Math.PI, 0.2);
      G.S.pos.y += 34;
      G.S.state = 'air';
      G.state.hold = true;
      await run(50, { x: 0, y: 1 });
    },
    frame: (t, u, beat) => {
      G.state.hold = true;
      if (beat >= 4) once('turn', () => G.act('turn'));
      G.input.s.override = { x: Math.sin(t * 1.1) * 0.45, y: 1 };
      const { x, y, z } = S.pos,
        a = S.yaw + Math.PI - 0.9 + u * 1.5,
        d = 9 - 2.4 * u;
      shot(
        [x + Math.sin(a) * d, y + 3.4 - u * 1.6, z + Math.cos(a) * d],
        [x + Math.sin(S.yaw) * 5, y + 0.2, z + Math.cos(S.yaw) * 5],
        64,
      );
      words('Glide across a whole island.', t, 0.4, 4.6);
    },
  },
  // --- Fight, with the real display
  fight: {
    bars: 2.5,
    hud: true,
    setup: async () => {
      learnAll();
      await at(60, 560, 0.4, 0.16);
      for (let i = 0; i < 5; i++) {
        const a = 0.4 + (i - 2) * 0.5;
        const [x, z] = [S.pos.x + Math.sin(a) * 7, S.pos.z + Math.cos(a) * 7];
        G.foes.spawn([x, G.solids.top(x, z), z], { body: 52, yaw: a + Math.PI });
      }
      await play(5, () => S.act);
      G.F.energy = 0.9;
    },
    frame: (t) => {
      think(() => null);
      words('Sun strikes the body. Moon strikes the mind.', t, 0.2, 4);
    },
  },
  // --- Four legends, one bar each
  ...Object.fromEntries(
    [
      ['mira', 2, 'Mira Ashflight'],
      ['kiran', 3, 'Kiran the Courier'],
      ['niemand', 2, 'Nobody'],
      ['goran', 1, 'Goran Mountainbreaker'],
    ].map(([id, skill, name], i) => [
      `legend-${id}`,
      {
        bars: 1.5,
        setup: `async () => {
          G.keep({ forms: ['jun', 'oda', 'mira', 'niemand', 'kiran', 'goran'] });
          await at(60, 560, ${i * 1.3}, 0.14);
          ${i % 2 ? "G.act('turn'); await run(130);" : ''}
          G.become('${id}');
          G.foes.clear();
          for (let k = 0; k < 5; k++) {
            const a = S.yaw + (k - 2) * 0.42, x = S.pos.x + Math.sin(a) * ${id === 'kiran' ? 5.5 : 8}, z = S.pos.z + Math.cos(a) * ${id === 'kiran' ? 5.5 : 8};
            const f = G.foes.spawn([x, G.solids.top(x, z), z], { body: 900, yaw: a + Math.PI });
            if (f) f.wait = 99;
          }
          await run(150);
          for (const k of Object.keys(G.skills.cool)) G.skills.cool[k] = 0;
          G.F.energy = 1;
          G.F.life = 100;
        }`,
        frame: `(t, u) => {
          alone(); G.F.life = 100; G.F.energy = 1; G.state.ghost = 0.2;
          if (t > ${id === 'kiran' ? 0 : 0.12}) once('skill', () => G.skills.use(${skill}));
          const { x, y, z } = S.pos, f = [Math.sin(S.yaw), Math.cos(S.yaw)], side = 1;
          ${
            id === 'goran'
              ? 'shot([x - f[0] * (9 - u) + f[1] * 3, y + 0.9, z - f[1] * (9 - u) - f[0] * 3], [x + f[0] * 2, y + 4.6, z + f[1] * 2], 60);'
              : 'shot([x + f[1] * side * (4.6 - 0.8 * u) + f[0] * (0.2 + u), y + 1.1, z - f[0] * side * (4.6 - 0.8 * u) + f[1] * (0.2 + u)], [x + f[0] * 2.2, y + 1.35, z + f[1] * 2.2], 56);'
          }
          words('${name}', t, 0.05, 9, 'name');
        }`,
      },
    ]),
  ),
  // --- Make her yours
  create: {
    bars: 1.5,
    hud: true,
    setup: async () => {
      await at(60, 640, 0.3, 0.1);
      G.openRole('figur', true);
      await run(60);
      reel.k = -1;
      reel.looks = [
        ['wind', 'band', 0],
        ['lang', 'falter', 3],
        ['locken', 'brille', 5],
        ['iro', 'nichts', 2],
        ['kurz', 'maske', 6],
        ['dutt', 'nadeln', 1],
        ['wild', 'hoerner', 4],
        ['pferdeschwanz', 'strohhut', 7],
      ];
      reel.dyes = (await import('./src/island/look.js')).DYES;
    },
    frame: (t, u, beat) => {
      const k = Math.min(7, Math.floor(beat * 1.34));
      if (k === reel.k) return;
      reel.k = k;
      const [style, gear, n] = reel.looks[k];
      const dyes = Object.fromEntries(
        Object.entries(reel.dyes).map(([key, list], i) => [key, list[(n * (i + 1) + i) % list.length]]),
      );
      G.keep({ figure: { ...G.get().figure, ...dyes, style, gear } });
      G.dress();
      G.menu.refresh();
      G.sound.play('learn');
    },
  },
  skills: {
    bars: 1,
    hud: true,
    setup: async () => {
      G.keep({ xp: 5200 });
      await at(50, 758, Math.PI, 0.1);
      G.act('turn');
      await run(130);
      G.openRole('koennen');
      await run(40);
      reel.k = -1;
    },
    frame: (t, u, beat) => {
      const k = Math.floor(beat * 4);
      if (k === reel.k) return;
      reel.k = k;
      const node = document.querySelector('#rolle .knoten.kann:not(.hat)');
      if (!node) return;
      node.click();
      document.querySelector('#rolle .detail button:not(.platz):not(.klein):not(:disabled)')?.click();
    },
  },
  // --- Big enemy
  boss: {
    bars: 3,
    hud: true,
    setup: async () => {
      await fork(['frei', 'teilen']);
      await play(500, () => G.foes.pool.some((f) => f.id === 'gast' && f.mode === 'move'));
      G.F.energy = 1;
    },
    frame: () => {
      G.F.life = Math.max(60, G.F.life);
      think(() => null);
    },
  },
  // --- Faster: half a bar each
  ...Object.fromEntries(
    [
      [
        '',
        "act('tech')",
        0,
        6,
        'x - f[0] * 4.4 - f[1] * 1.6, y + 1, z - f[1] * 4.4 + f[0] * 1.6], [x + f[0] * 5, y + 2.2, z + f[1] * 5], 60',
      ],
      [
        '',
        'skills.use(0)',
        1,
        10,
        'x - f[0] * 6 + f[1] * 2, y + 0.7, z - f[1] * 6 - f[0] * 2], [x + f[0] * 4, y + 2.6, z + f[1] * 4], 66',
      ],
      ['goran', 'skills.use(3)', 0, 6, 'x + f[1] * 6, y + 1, z - f[0] * 6], [x + f[0] * 3, y + 2, z + f[1] * 3], 58'],
      [
        'jun',
        'skills.use(2)',
        1,
        8,
        'x + f[0] * 4 - f[1] * 2.4, y + 1, z + f[1] * 4 + f[0] * 2.4], [x + f[0], y + 1.5, z + f[1]], 56',
      ],
    ].map(([id, skill, night, lead, view], i) => [
      `flash-${i}`,
      {
        bars: 0.5,
        setup: `async () => {
          G.keep({ forms: ['jun', 'oda', 'mira', 'niemand', 'kiran', 'goran'] });
          await at(60, 560, ${2 + i * 1.7}, 0.14);
          ${night ? "G.act('turn'); await run(130);" : ''}
          ${id ? `G.become('${id}');` : "learnAll(); G.keep({ skills: { ...G.get().skills, bar: ['wirbel', null, null, null] } });"}
          G.foes.clear();
          for (let k = 0; k < 5; k++) {
            const a = S.yaw + (k - 2) * 0.3, x = S.pos.x + Math.sin(a) * 7, z = S.pos.z + Math.cos(a) * 7;
            const e = G.foes.spawn([x, G.solids.top(x, z), z], { body: 900, yaw: a + Math.PI });
            if (e) e.wait = 99;
          }
          await run(150);
          for (const k of Object.keys(G.skills.cool)) G.skills.cool[k] = 0;
          G.F.energy = 1;
          G.${skill};
          await run(${lead});
        }`,
        frame: `(t, u) => {
          alone();
          const { x, y, z } = S.pos, f = [Math.sin(S.yaw), Math.cos(S.yaw)];
          shot([${view} - 6 * u, 0.12);
        }`,
      },
    ]),
  ),
  // --- One breath before the last hit
  breath: {
    bars: 1,
    setup: `async () => { ${VILLAGE} await roof(); }`,
    frame: (t, u) => {
      alone();
      const { x, y, z } = S.pos,
        a = S.yaw + 0.12;
      shot([x + Math.sin(a) * (1.5 - 0.35 * u), y + 1.42, z + Math.cos(a) * (1.5 - 0.35 * u)], [x, y + 1.46, z], 30);
    },
  },
  // --- The music holds its breath
  choice: {
    bars: 2,
    hud: true,
    talk: true,
    setup: async () => {
      const { T } = await import('./src/island/texts.js');
      await at(351, 345, Math.PI, 0.12);
      G.ask(
        T.choose.weg,
        ['dorf', 'riss', 'frei'].map((k) => [k, ...T.choose[k]]),
      );
      await run(30);
    },
    frame: (t, u, beat) => {
      document.activeElement?.blur();
      const all = [...document.querySelectorAll('.antwort')];
      all.forEach((e, i) => e.style.setProperty('--lit', i === Math.min(2, Math.floor(beat / 2.7)) ? 1.4 : 0.1));
    },
  },
  // --- Last picture
  end: {
    bars: 4,
    setup: `async () => { ${VILLAGE} G.cranes.spots.forEach((_, i) => G.cranes.taken.add(i)); await roof(); }`,
    frame: (t, u) => {
      once('turn', () => G.act('turn'));
      shot([310.4 + 2.6 * u, 18.1 + 0.9 * u, 325 + 3.6 * u], [271, 23.4 + 1.2 * u, 300], 52);
      alone();
      bigTitle('INFINITY', t, 0, 99, true);
    },
  },
};

/** The order of the cut. Together 36 bars. */
export const CUT = [
  ...['roof', 'shadows', 'face', 'run', 'turn', 'glide', 'fight', 'create', 'skills', 'choice'],
  ...['legend-mira', 'legend-kiran', 'legend-niemand', 'legend-goran', 'boss'],
  ...['flash-0', 'flash-1', 'flash-2', 'flash-3', 'breath', 'end'],
];
