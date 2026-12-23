// Only with ?test: manual clock, fixed frames, measuring and a test bot.
import { MAGIC } from '../palette/magic.js';
const G = window.G,
  { S, state } = G,
  DT = 1 / 60;
G.manual(true);
G.input.s.override = {};
const rest = () =>
  new Promise((r) => {
    const c = new MessageChannel();
    c.port1.onmessage = r;
    c.port2.postMessage(0);
  });
/** Draws two frames so the canvas shows the current state. */
window.pic = async () => {
  for (let i = 0; i < 2; i++) {
    G.draw();
    await rest();
  }
};
/** Starts the game with the first shrine lit and a technique chosen. */
window.ready = async () => {
  G.begin();
  await window.run(60);
  G.keep({ met: true, shrines: ['klippe'], last: 'klippe' });
  G.shrines[0].lit = true;
  G.state.save.tech = { body: 'glut', spirit: 'drache', name: '' };
  await window.run(420);
};
/** Simulates n frames with the given input, skipping dialogue; returns the position. */
window.run = async (n, input = {}) => {
  G.input.s.override = input;
  for (let i = 0; i < n; i++) {
    if (G.ui.talking) G.ui.advance();
    G.step(DT);
    if (i % 4 === 0) await rest();
  }
  G.input.s.override = {};
  await window.pic();
  return S.pos.toArray().map((v) => +v.toFixed(1));
};
/** The hero's movement state, exposed for the console. */
window.S = S;
/** Places the hero at (x, z), optionally at height up, and settles the camera. */
window.at = async (x, z, yaw = 0, pitch = 0.12, up = null) => {
  if (document.body.dataset.mode !== 'play') G.begin();
  const y = up ?? G.solids.top(x, z);
  G.put({ at: [x, y, z], yaw });
  G.cam.pitch = pitch;
  await window.run(20);
};
/** Median and longest time per frame in ms; gl.readPixels waits for the GPU. */
window.measure = async (n = 60, input = { x: 0, y: 1 }) => {
  const gl = G.renderer.getContext(),
    px = new Uint8Array(4),
    all = [],
    cpu = [];
  G.input.s.override = input;
  for (let i = 0; i < n; i++) {
    const t = performance.now();
    G.step(DT);
    G.draw();
    cpu.push(performance.now() - t);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    all.push(performance.now() - t);
    await rest();
  }
  G.input.s.override = {};
  all.sort((a, b) => a - b);
  cpu.sort((a, b) => a - b);
  const at = (l, q) => +l[Math.min(n - 1, Math.floor(n * q))].toFixed(1),
    i = G.renderer.info.render;
  return {
    mitte: at(all, 0.5),
    p95: at(all, 0.95),
    max: at(all, 1),
    cpu: at(cpu, 0.5),
    aufrufe: i.calls,
    dreiecke: i.triangles,
    bild: `${G.renderer.domElement.width}x${G.renderer.domElement.height}`,
  };
};
/** Test bot state: it walks to the goal, glides, fights on both sides and makes decisions. */
window.bot = {
  wahl: ['dorf', 'sturz', 'teilen'],
  fehler: [],
  good: true,
  deaths: 0,
  stuck: 0,
  skill: 1,
  log: [],
  side: 0,
};
let old = S.pos.clone(),
  mark = 0;
function think(goalOf) {
  const { foes, F, input, cam } = G,
    b = window.bot,
    P = S.pos;
  state.press = null;
  state.hold = false;
  input.s.override = {};
  if (S.frozen || S.down > 0 || state.film) return;
  const steer = (x, z) => {
    cam.yaw = Math.atan2(x - P.x, z - P.z);
    input.s.override = { x: 0, y: 1 };
  };
  const open = foes.pool.filter(foes.open),
    kneel = foes.kneeling.sort((a, c) => a.pos.distanceTo(P) - c.pos.distanceTo(P))[0];
  if (!open.length && kneel) {
    if (kneel.pos.distanceTo(P) > 2.8) steer(kneel.pos.x, kneel.pos.z);
    else state.press = b.good ? 'give' : 'take';
    return;
  }
  if (open.length) {
    const t = foes.nearest(P, 90);
    if (!t) return;
    const d = Math.hypot(t.pos.x - P.x, t.pos.z - P.z),
      sun = state.side === 'sonne';
    if ((sun && t.rules.body <= 0) || (!sun && t.rules.mind <= 0)) G.act('turn');
    const danger = foes.pool.some(
      (f) =>
        (f.mode === 'tell' && f.t > 0.42 && f.side === 'sonne') ||
        (f.mode === 'move' && f.move === 'leap' && f.t > 0.7),
    );
    if (danger && Math.random() < 0.35 * b.skill) {
      cam.yaw = Math.atan2(t.pos.x - P.x, t.pos.z - P.z);
      state.lastMove = input.s.override = { x: 1, y: -0.4 };
      G.act('dash');
      return;
    }
    if (F.energy >= 1 && Math.random() < 0.3) G.act('tech');
    else if (F.energy > 0.35 && Math.random() < 0.05) G.act(`skill${Math.floor(Math.random() * 4)}`);
    if (d > (state.side === 'sonne' ? 3 : 14)) steer(t.pos.x, t.pos.z);
    else G.act('hit');
    return;
  }
  const g = goalOf();
  if (!g || (G.quest.A.rift && !G.quest.A.hold)) return;
  if (Math.hypot(g.x - P.x, g.z - P.z) > 1.4) steer(g.x, g.z);
  if (S.state === 'air' && S.vel.y < 1) state.hold = true;
  if (state.clock - mark > 1.4) {
    if (old.distanceTo(P) < 2) {
      b.stuck++;
      b.side = 1;
      G.act('jump');
    }
    old = P.clone();
    mark = state.clock;
  }
  if (b.side > 0) {
    b.side -= DT;
    input.s.override = { x: 0.9, y: 0.5 };
  }
}
/** One decision of the test bot, e.g. to drive it frame by frame. */
window.think = think;
/** Lets the test bot play for up to limit seconds or until stop(); returns a summary. */
window.play = async (limit, stop = () => false, goalOf = () => G.quest.goal()?.at) => {
  const t0 = state.clock,
    b = window.bot;
  let rifts = G.get().rifts.length,
    down = false,
    told = G.get().story;
  while (state.clock - t0 < limit && !stop() && document.body.dataset.mode !== 'end') {
    if (S.down > 0 && !down) b.deaths++;
    down = S.down > 0;
    if (G.get().rifts.length !== rifts) {
      rifts = G.get().rifts.length;
      b.log.push([G.get().rifts.at(-1), Math.round(state.clock - t0)]);
    }
    if (G.get().story !== told) {
      told = G.get().story;
      b.log.push([G.story.step, Math.round(state.clock - t0)]);
    }
    think(goalOf);
    if (G.ui.talking) G.ui.advance();
    G.step(DT);
    if (Math.round(state.clock * 60) % 6 === 0) await rest();
  }
  G.input.s.override = {};
  await window.pic();
  return {
    t: Math.round(state.clock - t0),
    pos: S.pos.toArray().map(Math.round),
    goal: document.querySelector('#goal').textContent,
    mode: document.body.dataset.mode,
    story: G.story.step,
    isle: { ...G.get(), cranes: G.get().cranes.length },
    given: state.save.given,
    taken: state.save.taken,
    life: Math.round(G.F.life),
    foes: G.foes.pool.map((f) => f.mode),
    ...b,
  };
};

/** Contact sheet: several states side by side. list: [[name, async () => set up the state]] */
window.sheet = async (list, { cols = 3, crop = [0.2, 0.05, 0.6, 0.85] } = {}) => {
  let o = document.querySelector('#bogen');
  if (!o) {
    o = document.createElement('canvas');
    o.id = 'bogen';
    o.style.cssText = 'position:fixed;inset:0;z-index:99;width:100%;height:100%';
    document.body.append(o);
  }
  o.hidden = false;
  o.width = 1440;
  o.height = 820;
  const c = o.getContext('2d'),
    rows = Math.ceil(list.length / cols),
    w = 1440 / cols,
    h = 820 / rows,
    cv = G.renderer.domElement;
  c.fillStyle = MAGIC.testCanvas.background;
  c.fillRect(0, 0, 1440, 820);
  for (const [i, [name, go]] of list.entries()) {
    await go();
    G.draw();
    const ch = crop[3] * cv.height,
      cw = (ch * w) / h,
      cx = (crop[0] + crop[2] / 2) * cv.width;
    c.drawImage(cv, cx - cw / 2, crop[1] * cv.height, cw, ch, (i % cols) * w, Math.floor(i / cols) * h, w - 2, h - 2);
    c.fillStyle = MAGIC.testCanvas.text;
    c.font = 'bold 20px sans-serif';
    c.fillText(name, (i % cols) * w + 8, Math.floor(i / cols) * h + 24);
  }
};
/** Triggers a skill in front of four tough echoes and runs n more frames. */
window.castSkill = async (id, n = 26) => {
  const { S, F, foes, skills } = G;
  foes.clear();
  skills.stop();
  skills.A.anchor = null;
  F.life = 100;
  S.act = null;
  S.dash = 0;
  state.ghost = 0;
  for (let i = 0; i < 4; i++) {
    const a = S.yaw + (i - 1.5) * 0.5,
      x = S.pos.x + Math.sin(a) * 7,
      z = S.pos.z + Math.cos(a) * 7;
    foes.spawn([x, G.solids.top(x, z), z], { body: 900, yaw: S.yaw + Math.PI });
  }
  await window.run(130);
  F.energy = 1;
  G.keep({
    skills: { ...G.get().skills, learned: [...new Set([...G.get().skills.learned, id])], bar: [id, null, null, null] },
  });
  for (const k of Object.keys(skills.cool)) skills.cool[k] = 0;
  G.cam.yaw = S.yaw;
  const r = skills.use(0);
  await window.run(n);
  return r;
};
/** Waits for the title screen, then runs window.ready(). */
window.boot = async () => {
  while (!window.play || document.body.dataset.mode !== 'title') await new Promise((r) => setTimeout(r, 200));
  await window.ready();
};

/** Spends skill points like someone who tries everything. */
window.learnAll = async () => {
  const K = await import('../island/skills.js');
  let w = { level: G.quest.level(), rifts: G.get().rifts.length, extra: G.get().extra, ...G.get().skills };
  for (let again = true; again; ) {
    again = false;
    for (const id of Object.keys(K.NODES)) {
      const n = K.learn(id, w);
      if (n !== w) {
        w = n;
        again = true;
        break;
      }
    }
  }
  G.keep({ skills: { home: w.home, learned: w.learned, bar: w.bar } });
  G.skills.refresh();
  return w.learned;
};
/** From the fork in the path: save state just before the trial. */
window.fork = async (path) => {
  window.bot.wahl = path;
  window.bot.log = [];
  const over = G.get().story >= 18 || document.body.dataset.mode === 'end';
  if (over) {
    state.film = null;
    document.body.dataset.mode = 'play';
  } else G.story.reset();
  G.keep({
    story: 11,
    path: null,
    ende: null,
    fate: {},
    rifts: ['wiese', 'bambus'],
    xp: 1500,
    shrines: ['klippe', 'inseln', 'hafen', 'baum'],
    last: 'inseln',
  });
  for (const r of G.rifts) {
    r.open = !['wiese', 'bambus'].includes(r.id);
  }
  if (over) G.story.run();
  await window.learnAll();
  await window.run(120);
};
window.addEventListener('error', (e) => window.bot.fehler.push(String(e.message)));
window.addEventListener('unhandledrejection', (e) => window.bot.fehler.push(String(e.reason?.stack ?? e.reason)));

/** Plays one path from the fork to the end. */
window.playPath = async (wahl, good, budget = 26000) => {
  window.bot.good = good;
  window.bot.deaths = 0;
  await window.fork(wahl);
  const t = Date.now();
  let r;
  while (Date.now() - t < budget) {
    r = await window.play(60);
    if (r.mode === 'end') break;
  }
  return { wahl, good, ...window.brief(r) };
};
/** Condenses a window.play result to the values worth comparing. */
window.brief = (r) => ({
  story: r.story,
  goal: r.goal,
  log: r.log.map((l) => l.join(' ')).join(', '),
  deaths: r.deaths,
  fate: r.isle.fate,
  ende: r.isle.ende,
  titel: document.querySelector('#end h2').textContent,
  mode: r.mode,
  bag: r.isle.bag.length,
  forms: r.isle.forms.length,
  soul: Math.round(state.save.soul.value),
  schatten: [0, 1].map((i) => G.shadows[i].on),
  pos: r.pos,
  foes: r.foes.join(' '),
  fehler: window.bot.fehler,
});

/** Fake controller for testing: tap('a'), tap(['lt','x']), sticks([x,y],[x,y]). */
window.controller = (id = 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)') => {
  const B = {
      a: 0,
      b: 1,
      x: 2,
      y: 3,
      lb: 4,
      rb: 5,
      lt: 6,
      rt: 7,
      back: 8,
      start: 9,
      up: 12,
      down: 13,
      left: 14,
      right: 15,
    },
    pad = {
      id,
      index: 0,
      connected: true,
      mapping: 'standard',
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ value: 0 })),
      vibrationActuator: {
        n: 0,
        playEffect() {
          this.n++;
          return Promise.resolve();
        },
      },
    };
  navigator.getGamepads = () => [pad];
  /** Steps the game n frames without drawing. */
  window.st = async (n) => {
    for (let i = 0; i < n; i++) {
      G.step(DT);
      if (i % 4 === 0) await rest();
    }
  };
  /** Sets one or more pad buttons to value v. */
  window.press = (b, v) => {
    for (const k of [b].flat()) pad.buttons[B[k]].value = v;
  };
  /** Presses buttons for n frames, releases them and waits after frames. */
  window.tap = async (b, n = 3, after = 6) => {
    window.press(b, 1);
    await window.st(n);
    window.press(b, 0);
    await window.st(after);
  };
  /** Sets the left and right stick axes. */
  window.sticks = (l, r = [0, 0]) => {
    pad.axes = [...l, ...r];
  };
  return pad;
};
