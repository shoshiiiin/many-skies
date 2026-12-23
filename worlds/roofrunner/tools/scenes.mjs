// The trailer, scene by scene. Both functions run inside the page: setup() without the camera,
// frame(t) before every picture. Helpers come from src/dev/island.js, captions from record.mjs.

export const SCENES = {
  turn: {
    seconds: 6,
    setup: async () => {
      await at(150, 610, -2.2, 0.1);
      await run(120, { x: 0, y: 1 });
    },
    frame: (t) => {
      G.input.s.override = { x: 0.25, y: 1 };
      G.cam.yaw += 0.0035;
      G.cam.pitch = 0.06;
      if (t > 1.6 && !reel.a) reel.a = G.act('turn') ?? 1;
      if (t > 4.4 && !reel.b) reel.b = G.act('turn') ?? 1;
      caption('Turn the sun into the moon', t, 1.4, 5.2);
    },
  },
  fight: {
    seconds: 8,
    setup: async () => {
      learnAll();
      await at(60, 560, 0.4, 0.16);
      for (let i = 0; i < 5; i++) {
        const a = 0.4 + (i - 2) * 0.5;
        const [x, z] = [S.pos.x + Math.sin(a) * 9, S.pos.z + Math.cos(a) * 9];
        G.foes.spawn([x, G.solids.top(x, z), z], { body: 60, yaw: a + Math.PI });
      }
      await run(90);
      G.F.energy = 0.8;
    },
    frame: (t) => {
      think(() => null);
      caption('Sun hits the body. Moon hits the mind.', t, 0.5, 4);
    },
  },
  glide: {
    seconds: 6,
    setup: async () => {
      await at(50, 742, Math.PI, 0.2);
      G.S.pos.y += 34;
      G.S.state = 'air';
      G.state.hold = true;
      await run(50, { x: 0, y: 1 });
    },
    frame: (t) => {
      G.state.hold = true;
      G.input.s.override = { x: Math.sin(t * 0.9) * 0.35, y: 1 };
      G.cam.pitch = 0.24 - t * 0.02;
      caption('An open island, two kilometres wide', t, 0.4, 4.4);
    },
  },
  village: {
    seconds: 2.8,
    setup: async () => {
      await at(330, 392, Math.PI, 0.08);
      await run(20, { x: 0, y: 1 });
    },
    frame: () => {
      G.input.s.override = { x: 0.12, y: 1 };
    },
  },
  legends: {
    seconds: 11.2,
    setup: async () => {
      G.keep({ forms: ['jun', 'oda', 'mira', 'niemand', 'kiran', 'goran'] });
      await at(60, 560, 0, 0.14);
      reel.names = [
        'Become Mira Ashflight',
        'Become Kiran the Courier',
        'Become Nobody',
        'Become Goran Mountainbreaker',
      ];
      reel.cast = [
        ['mira', 0],
        ['kiran', 3],
        ['niemand', 1],
        ['goran', 1],
      ];
      reel.foes = () => {
        G.foes.clear();
        for (let i = 0; i < 5; i++) {
          const a = S.yaw + (i - 2) * 0.42;
          const [x, z] = [S.pos.x + Math.sin(a) * 8, S.pos.z + Math.cos(a) * 8];
          const f = G.foes.spawn([x, G.solids.top(x, z), z], { body: 900, yaw: a + Math.PI });
          if (f) f.wait = 9;
        }
      };
      reel.foes();
      await run(140);
      reel.k = -1;
    },
    frame: (t) => {
      const k = Math.floor(t / 2.8),
        u = t - k * 2.8;
      G.input.s.override = {};
      G.F.life = 100;
      G.F.energy = 1;
      G.state.ghost = 0.2;
      if (k !== reel.k) {
        reel.k = k;
        reel.did = false;
        G.skills.stop();
        G.become(reel.cast[k][0]);
        G.foes.pool
          .filter((f) => f.mode !== 'off')
          .forEach((f, i) => {
            const a = G.cam.yaw + (i - 2) * 0.3;
            f.wait = 9;
            f.pos.set(S.pos.x + Math.sin(a) * 8, S.pos.y, S.pos.z + Math.cos(a) * 8);
          });
        for (const id of Object.keys(G.skills.cool)) G.skills.cool[id] = 0;
      }
      if (u > 0.75 && !reel.did) {
        reel.did = true;
        G.skills.use(reel.cast[k][1]);
      }
      G.cam.yaw += 0.0025;
      if (k === 3) G.cam.pitch += (-0.22 - G.cam.pitch) * 0.05; // look up at the giant
      caption(reel.names[k], u, 0.1, 2.7);
    },
  },
  create: {
    seconds: 5.4,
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
    frame: (t) => {
      const k = Math.min(7, Math.floor(t / 0.66));
      if (k !== reel.k) {
        reel.k = k;
        const [style, gear, n] = reel.looks[k];
        const dyes = Object.fromEntries(
          Object.entries(reel.dyes).map(([key, list], i) => [key, list[(n * (i + 1) + i) % list.length]]),
        );
        G.keep({ figure: { ...G.get().figure, ...dyes, style, gear } });
        G.dress();
        G.menu.refresh();
      }
      caption('', t, 0, 0);
    },
  },
  skills: {
    seconds: 4,
    setup: async () => {
      G.keep({ xp: 2600 });
      await at(50, 758, Math.PI, 0.1);
      G.foes.clear();
      G.openRole('koennen');
      await run(40);
      reel.k = -1;
    },
    frame: (t) => {
      const k = Math.floor(t / 0.32);
      if (k === reel.k) return;
      reel.k = k;
      const node = document.querySelector('#rolle .knoten.kann:not(.hat)');
      if (!node) return;
      node.click();
      document.querySelector('#rolle .detail button:not(.platz):not(.klein):not(:disabled)')?.click();
    },
  },
  boss: {
    seconds: 7,
    setup: async () => {
      await fork(['frei', 'teilen']);
      document.querySelector('#caption').style.top = '17vh'; // below the health bars
      await play(500, () => G.foes.pool.some((f) => f.id === 'gast' && f.mode === 'move'));
      G.F.energy = 1;
    },
    frame: (t) => {
      think(() => null);
      caption('Every rift hides a legend', t, 2.8, 6.4);
    },
  },
  choice: {
    talk: true, // shows the real question instead of letting the bot answer
    seconds: 4,
    setup: async () => {
      const { T } = await import('./src/island/texts.js');
      await at(351, 345, Math.PI, 0.12);
      G.ask(
        T.choose.weg,
        ['dorf', 'riss', 'frei'].map((k) => [k, ...T.choose[k]]),
      );
      await run(20);
    },
    frame: (t) => {
      document.activeElement?.blur();
      const all = [...document.querySelectorAll('.antwort')];
      all.forEach((e, i) => e.classList.toggle('pad-focus', i === Math.min(2, Math.floor(t / 1.1))));
      caption('Three paths, five endings', t, 0.3, 3.7);
    },
  },
  end: {
    seconds: 5,
    setup: async () => {
      await at(50, 758, Math.PI, 0.02);
      G.act('turn');
      await run(150);
      document.querySelector('#hud').style.display = 'none';
      const card = document.createElement('div');
      card.style.cssText =
        'position:fixed;inset:0;z-index:95;display:grid;place-content:center;justify-items:center;gap:22px;text-align:center;color:#fff3dd;font:400 54px/1.1 Brush,cursive;background:rgb(23 19 42/.45)';
      card.innerHTML =
        '<b style="font:400 210px/1 Brush;-webkit-text-stroke:.09em #2a1c33;paint-order:stroke fill">Many Skies</b><span>Open source. Build the next world with us.</span><span style="font:900 38px/1 Maru,sans-serif;color:#f6b23c">github.com/shoshiiiin/many-skies</span>';
      document.body.append(card);
      reel.card = card;
    },
    frame: (t) => {
      G.cam.yaw += 0.002;
      reel.card.style.opacity = Math.min(1, t / 0.5);
    },
  },
};
