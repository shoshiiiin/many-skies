// Chapter 1 "The Bright Sun": puts everything together and keeps the clock.
import * as THREE from 'three';
import { U } from '../toon.js';
import { clamp, lerp, damp, angle, smooth } from '../noise.js';
import { createDust } from '../fx.js';
import { createInput } from '../input.js';
import { createSound } from '../audio/index.js';
import { createGlass } from '../glass/index.js';
import { createMood } from '../audio/mood.js';
import { createMixer, hearInterface } from '../audio/interface.js';
import { loadClips } from '../rpg/clips.js';
import { createHero } from '../rpg/hero.js';
import { deed, sideOf } from '../rpg/soul.js';
import { load, write, fresh } from '../rpg/save.js';
import { openStore } from '../rpg/store.js';
import { SUN, MOON } from '../rpg/rules.js';
import { createCinema } from '../scene/film.js';
import { wearOutfit, LOOK } from '../scene/dress.js';
import { makeEcho } from '../scene/foe.js';
import { createWorld, PLACE, ARENA_R } from './stage.js';
import { createEffects } from './effects.js';
import { createShots } from './projectiles.js';
import { createFoes } from './foes.js';
import { createKeeper } from './keeper.js';
import { createRunner } from './runner.js';
import { createFight } from './combat.js';
import { createCompanions, createSpirits } from './companions.js';
import { createUi } from './ui.js';
import { chapter } from './story.js';
import { L } from './texts.js';
import { LIGHT, OUTFIT, HAIR, LOOK_HARU, GOLD, SILVER, EMBER } from '../palette/chapter.js';
import { STAGE } from '../palette/stage.js';
const SPAWN = [PLACE.start, [20, 9.5, 66], [-24, 0, 9], PLACE.seal2, [-30, 10, -75], [-34, 11.2, 66]],
  HOLD = 0.85,
  FOES = 3,
  STEP = 1 / 60,
  SUN_UP = 0.25,
  V3 = (a) => (Array.isArray(a) ? new THREE.Vector3(...a) : (a.pos ?? a).clone());
const params = new URLSearchParams(location.search),
  testing = params.has('test'),
  touch = matchMedia('(pointer:coarse)').matches,
  calm = matchMedia('(prefers-reduced-motion:reduce)').matches,
  tickOver = () => new Promise((r) => setTimeout(r, 0));
document.body.dataset.touch = touch;
const ui = createUi({ touch });
async function main() {
  const canvas = document.querySelector('#view'),
    renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.info.autoReset = false;
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(58, 1, 0.15, 1400),
    store = testing ? { getItem: () => null, setItem() {} } : openStore(),
    sunAt = (y) => U.uSun.value.set(0.36, y, -0.9).normalize();
  sunAt(SUN_UP);
  U.uWind.value = 0.4;
  const sun = new THREE.DirectionalLight(STAGE.light.white, 4),
    hemi = new THREE.HemisphereLight(STAGE.light.white, STAGE.light.white, 1.7),
    fill = new THREE.DirectionalLight(STAGE.light.white, 0.6);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(touch ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 24, bottom: -18, near: 1, far: 150 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.05;
  scene.add(sun, sun.target, hemi, fill, fill.target);
  const state = {
      save: load(store) ?? fresh(),
      side: SUN,
      canTurn: false,
      sinceTurn: 9,
      clock: 0,
      shake: 0,
      stop: 0,
      slow: null,
      flash: 0,
      ink: 0,
      circle: null,
      prompt: null,
      locked: false,
      film: null,
      shot: null,
      goal: null,
      follow: false,
      fade: 1,
      fadeTo: 0,
      check: PLACE.start,
      moon: 0,
      wave: -1,
      dusk: null,
      eclipse: 0,
      over: false,
      running: false,
      fallen: 0,
      bars: 0,
      ally: 3,
    },
    waiters = [];
  ui.load(0.08);
  await tickOver();
  const clips = await loadClips();
  const world = createWorld(scene, state);
  ui.load(0.35);
  await tickOver();
  const lookOf = (l) => ({ ...LOOK, ...OUTFIT[l.outfit], hair: HAIR[l.hair] }),
    hero = await createHero(clips),
    outfit = wearOutfit(hero, LOOK);
  outfit.recolor(lookOf(state.save.look));
  scene.add(hero.root);
  ui.load(0.5);
  const dust = createDust(scene),
    fx = createEffects(scene),
    sound = createSound({ remember: !testing }),
    mood = createMood(),
    glass = createGlass(renderer, { calm }),
    cine = createCinema(renderer, scene, camera, { glass }),
    v = new THREE.Vector3(),
    w = new THREE.Vector3();
  const foot = (x, y, z, kind) => {
    const n = { step: 2, jump: 9, land: 14, splash: 6 }[kind];
    for (let i = 0; i < n; i++) {
      const wet = kind === 'splash',
        s = kind === 'step' ? 0.9 : 3;
      dust.emit({
        x: x + (Math.random() - 0.5) * 0.4,
        y: y + 0.08,
        z: z + (Math.random() - 0.5) * 0.4,
        vx: (Math.random() - 0.5) * s,
        vy: wet ? 2 + Math.random() * 2.4 : 0.4 + Math.random() * 0.9,
        vz: (Math.random() - 0.5) * s,
        g: wet ? 11 : 0,
        life: 0.55,
        size: wet ? 0.16 : 0.24,
        grow: wet ? 0.4 : 1.6,
        color: state.side === MOON ? STAGE.dust.moon : wet ? STAGE.dust.wet : STAGE.dust.dry,
        a: 0.6,
      });
    }
  };
  const runner = createRunner({ solids: world.solids, hero, outfit, foot, sound }),
    S = runner.S,
    shots = createShots(scene, fx, {
      struck: (...a) => fight.struck(...a),
      touched: (o) => fight.attacked(o.from, o.dmg),
    }),
    foes = createFoes({
      solids: world.solids,
      fx,
      shots,
      state,
      sound,
      hooks: {
        attack: (f, d) => fight.attacked(f, d),
        down: () => {
          fight.slow(0.6, 0.3);
          fight.shake(0.35);
          state.ink = calm ? 0 : 0.07;
        },
      },
    });
  const turned = () => {
      state.wave = 0;
      cine.look.uWaveAt.value.copy(S.pos);
      cine.look.uFrom.value = cine.look.uTo.value;
      cine.look.uTo.value = state.side === MOON ? 1 : 0;
    },
    fight = createFight({ runner, foes, shots, fx, state, sound, ui, turned, calm });
  state.fight = fight;
  const F = fight.F,
    keeper = createKeeper({
      fx,
      shots,
      state,
      sound,
      world,
      hooks: {
        attack: (f, d) => fight.attacked(f, d),
        burn: (d) => fight.hurt(d),
        shake: fight.shake,
        tip: (k) => {
          if (!state.toldHeat) {
            state.toldHeat = true;
            ui.tip(k, 6);
          }
        },
      },
    });
  for (let i = 0; i < FOES; i++) {
    const h = await createHero(clips);
    scene.add(h.root);
    foes.add(h, makeEcho(h), { id: i });
    ui.load(0.55 + i * 0.1);
  }
  {
    const h = await createHero(clips);
    scene.add(h.root);
    foes.add(
      h,
      makeEcho(h, {
        look: LOOK_HARU,
        face: STAGE.haruEcho.face,
        horn: STAGE.haruEcho.horn,
        ragColor: STAGE.haruEcho.rag,
        skin: STAGE.haruEcho.skin,
        collar: STAGE.haruEcho.collar,
        glow: STAGE.haruEcho.glow,
        halo: true,
        size: 1.85,
      }),
      { id: 'haru', boss: true, big: 1.35, brain: keeper.brain },
    );
    ui.load(0.88);
  }
  const companions = createCompanions(scene, world.solids),
    spirits = createSpirits(scene),
    input = createInput(canvas, (a) => act(a), {
      map: {
        Space: 'jump',
        KeyM: 'sound',
        KeyQ: 'turn',
        KeyR: 'tech',
        ShiftLeft: 'dash',
        ShiftRight: 'dash',
        KeyJ: 'hit',
        Escape: 'pause',
        KeyP: 'pause',
      },
      left: 'hit',
      right: 'turn',
    }),
    cam = {
      yaw: Math.PI / 2,
      pitch: 0.16,
      dist: 5.4,
      pos: new THREE.Vector3(),
      look: new THREE.Vector3(),
      fov: 58,
      fresh: true,
    };
  const save = () => state.save,
    keep = (patch) => {
      state.save = { ...state.save, ...patch };
      write(store, state.save);
    },
    playing = () => document.body.dataset.mode === 'play',
    free = () => playing() && !ui.talking && !state.film;
  const grab = () => {
      if (touch || testing) return;
      const p = canvas.requestPointerLock?.();
      p?.then?.(
        () => {
          input.s.loose = false;
        },
        () => {
          input.s.loose = true;
        },
      );
    },
    release = () => {
      if (document.pointerLockElement) {
        state.letGo = true;
        document.exitPointerLock();
      }
    };
  function act(a) {
    if (a === 'sound') {
      sound.toggle();
      return;
    }
    if (a === 'pause') {
      if (playing()) pause();
      else if (document.body.dataset.mode === 'pause') resume();
      return;
    }
    if (a === 'grab') {
      if (playing()) grab();
      return;
    }
    if (!free()) return;
    if (a === 'jump') S.buffer = 0.14;
    else if (a === 'hit') {
      if (state.canFight !== false) fight.press();
    } else if (a === 'dash') {
      const i = state.lastMove;
      runner.dash(i && Math.hypot(i.x, i.y) > 0.3 ? cam.yaw - Math.atan2(i.x, i.y) : undefined);
    } else if (a === 'turn') fight.turn();
    else if (a === 'tech') fight.technique();
  }
  function pause() {
    ui.mode('pause');
    document.querySelector('#pause-tech').hidden = !state.save.tech;
    release();
  }
  function resume() {
    ui.mode('play');
    input.clear();
    grab();
  }
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement) return;
    if (state.letGo) {
      state.letGo = false;
      return;
    }
    if (free() && !state.over) pause();
  });
  // Building blocks for the script
  const until = (test) => new Promise((done) => waiters.push({ test, done })),
    wait = (t) => {
      const end = state.clock + t;
      return until(() => state.clock >= end);
    };
  const shotFor = (kind, foe) => {
    // Shot for conversations: hero large in frame, sun behind her or the other person in view
    const p = S.pos,
      up = (y) => p.y + y;
    if (kind === 'foe' && foe) {
      const b = foe.big ?? 1,
        a = Math.atan2(foe.pos.x - p.x, foe.pos.z - p.z),
        sx = Math.sin(a),
        sz = Math.cos(a);
      S.turnTo = a;
      return {
        p: [p.x - sx * 2.6 + sz * 1.5, up(1.9), p.z - sz * 2.6 - sx * 1.5],
        l: [foe.pos.x, foe.pos.y + 1.35 * b, foe.pos.z],
        fov: 44,
      };
    }
    if (kind === 'ropes') {
      S.turnTo = Math.atan2(0.36, -0.9);
      return { p: [p.x - 1.1, up(1.7), p.z + 4.2], l: [p.x + 1.1, up(2.35), p.z - 4], fov: 50 };
    }
    if (kind === 'plates') {
      S.turnTo = Math.PI / 2;
      return { p: [p.x - 4.4, up(2), p.z + 1.6], l: [p.x + 6, up(2.4), p.z - 1.2], fov: 52 };
    }
    S.turnTo = 0.35;
    return { p: [p.x + 0.55, up(1.45), p.z + 3.5], l: [p.x - 0.1, up(1.32), p.z], fov: 46 };
  };
  const say = async (key, { shot = 'duo', foe } = {}) => {
    S.frozen = true;
    input.clear();
    state.shot = shotFor(shot, foe);
    state.cut = true;
    for (const [who, text] of L.talk[key]) {
      companions.talk(who);
      sound.play('talk', { who });
      if (testing && !params.has('talk')) {
        state.said = [...(state.said ?? []), key];
        await wait(0.05);
      } else await ui.say(who, text, state.save.look.name);
    }
    ui.hush();
    state.shot = null;
    S.turnTo = undefined;
    S.frozen = false;
    cam.fresh = true;
  };
  const film = async (o) => {
      S.frozen = true;
      input.clear();
      state.film = { t: 0, ...o };
      await until(() => state.film.t >= o.dur);
      state.film = null;
      S.frozen = false;
      cam.fresh = true;
    },
    goal = (key, at) => {
      ui.goal(key);
      state.goal = key ? at : null;
    };
  const hold = async (o) => {
      const p = { ...o, hold: 0, which: null, done: null };
      state.prompt = p;
      await until(() => state.prompt?.done ?? p.done);
      state.prompt = null;
      S.kneel = false;
      return p.done;
    },
    blink = () => {
      state.fade = 1;
      state.fadeTo = 0;
    },
    cheer = (at) => {
      v.set(at[0], at[1] + 1.8, at[2]);
      fx.ring(v, 9, GOLD, { life: 0.9 });
      fx.burst(v, { n: 60, color: STAGE.cheerSpark, glow: 3, speed: 7, up: 9, g: 4, life: 1.8 });
      fight.shake(0.5);
      state.flash = calm ? 0.1 : 0.4;
      sound.play('shrine');
      fight.heal(100);
    };
  const nearHome = (p) => {
    const s = world.stage.town.spots.reduce((a, b) =>
      Math.hypot(b[0] - p.x, b[1] - p.z) < Math.hypot(a[0] - p.x, a[1] - p.z) ? b : a,
    );
    return new THREE.Vector3(s[0], world.ground(s[0], s[1] + 12, 40) + 3, s[1] + 6);
  };
  function fate(good, amount, who, from) {
    const soul = deed(state.save.soul, { amount: good ? amount : -amount, who });
    keep({ soul, given: state.save.given + (good ? 1 : 0), taken: state.save.taken + (good ? 0 : 1) });
    if (good) {
      fight.heal(20);
      spirits.send(from, nearHome(from));
      sound.play('giveBack');
    } else {
      sound.play('devour');
      fight.heal(40);
      for (let i = 0; i < 3; i++)
        fx.ring(v.copy(S.pos).setY(S.pos.y + 0.4 + i * 0.6), 2.4 + i, STAGE.healRing, { life: 0.7 });
      fx.burst(v.copy(S.pos).setY(S.pos.y + 1), { n: 30, color: STAGE.healSpark, speed: 5, up: 5, g: -2, life: 1.2 });
      fight.shake(0.4);
    }
    dressSoul();
  }
  function dressSoul() {
    const { value } = state.save.soul,
      k = clamp(Math.abs(value) / 70),
      base = lookOf(state.save.look),
      mixTo = (hex) => `#${new THREE.Color(base.red).lerp(new THREE.Color(hex), k).getHexString()}`;
    outfit.recolor({
      ...base,
      red: mixTo(value >= 0 ? STAGE.soul.bright : STAGE.soul.dark),
      iris: value < -14 ? STAGE.soul.darkIris : base.iris,
    });
  }
  dressSoul();
  function decide(f, good) {
    fate(
      good,
      8,
      null,
      v
        .copy(f.pos)
        .setY(f.pos.y + 1)
        .clone(),
    );
    foes.leave(f);
  }
  const ascend = async () => {
    S.frozen = true;
    world.arena.group.visible = true;
    sound.play('updraft');
    state.film = {
      t: 0,
      dur: 9,
      from: [PLACE.gate[0] + 9, PLACE.gate[1] + 2, PLACE.gate[2] + 13],
      to: [PLACE.gate[0] + 9, PLACE.gate[1] + 6, PLACE.gate[2] + 13],
      look: 'hero',
      fov: 52,
    };
    S.lift = 26;
    await wait(1.9);
    state.fadeTo = 1;
    await wait(0.6);
    S.lift = 0;
    state.film = null;
    const [x, y, z] = PLACE.arena;
    runner.place([x, y, z + 14], Math.PI);
    companions.snap(S.pos, S.yaw);
    cam.yaw = Math.PI;
    state.fadeTo = 0;
    S.frozen = false;
  };
  async function ending(pick, boss) {
    const good = pick === 'give',
      [x, y, z] = PLACE.arena;
    state.over = true;
    fight.heal(100);
    keeper.reset();
    fate(good, 30, 'haru', v.copy(boss.pos).clone());
    if (state.side === MOON) flip();
    state.canTurn = false;
    world.arena.uHeat.value = 0;
    S.frozen = true;
    S.turnTo = Math.atan2(0.36, -0.9);
    companions.snap(S.pos, S.yaw);
    const back = [x - 4.5, y + 1.5, z + 13.5],
      ahead = [x + 3.2, y + 3.1, z - 8];
    world.beam.m.visible = false;
    runner.place([x - 1.5, y, z + 7], Math.atan2(0.36, -0.9));
    if (good) {
      state.film = { t: 0, dur: 12, from: back, to: [x - 6, y + 2.8, z + 17], look: ahead, fov: 50 };
      state.dusk = { t: 0 };
      await until(() => state.dusk.t > 4.6);
      foes.leave(boss);
      await wait(1.4);
      state.film = null;
      await say('endGive', { shot: 'ropes' });
      S.frozen = true;
      for (let i = 0; i < 4; i++)
        spirits.send(new THREE.Vector3(-40 + i * 24, 14, -30), new THREE.Vector3(-50 + i * 26, 8, -46));
      await film({ dur: 6, from: [-40, 34, 70], to: [-18, 40, 84], look: [0, 12, -60], lookTo: [6, 22, -80], fov: 52 });
    } else {
      foes.leave(boss);
      state.film = { t: 0, dur: 9, from: back, to: [x - 3.5, y + 1.6, z + 12], look: ahead, fov: 50 };
      state.eclipseTo = 1;
      await wait(5);
      state.film = null;
      await say('endTake');
    }
    keep({ step: 5 });
    state.film = {
      t: 0,
      dur: 60,
      from: good ? [-18, 40, 84] : [x - 7, y + 2, z + 19],
      to: good ? [30, 46, 92] : [x - 9, y + 4, z + 22],
      look: good ? [6, 22, -80] : ahead,
      fov: 52,
    };
    ui.end({
      good,
      given: state.save.given,
      taken: state.save.taken,
      side: sideOf(state.save.soul.value),
      time: state.save.time,
    });
    release();
    S.frozen = false;
    goal(null);
  }
  function flip() {
    const t = state.canTurn;
    state.canTurn = true;
    F.turnWait = 0;
    fight.turn();
    state.sinceTurn = 9;
    state.canTurn = t;
  }
  const g = {
    L,
    S,
    save,
    state,
    runner,
    foes,
    world,
    spirits,
    companions,
    until,
    wait,
    say,
    film,
    goal,
    hold,
    cheer,
    blink,
    ascend,
    ending,
    flip,
    tip: ui.tip,
    untip: ui.untip,
    above: (h) => S.pos.clone().add(new THREE.Vector3(0.5, h, 1)),
    calm: () => {
      shots.clearOrbs();
      S.act = null;
      S.vel.multiplyScalar(0.2);
    },
    step: (n) => {
      state.check = SPAWN[n];
      keep({ step: n });
    },
    forge: () =>
      new Promise((done) => {
        if (testing && !params.has('talk')) {
          keep({ tech: { body: 'glut', spirit: 'drache', name: '' } });
          done();
          return;
        }
        release();
        ui.forge(state.save.tech, (tech) => {
          keep({ tech });
          ui.mode('play');
          grab();
          done();
        });
      }),
    wispFate(pick) {
      spirits.child.on = false;
      if (pick === 'give') world.uLamp.value = 1;
      fate(pick === 'give', 14, 'kind', spirits.child.pos.clone());
    },
  };
  function begin() {
    const n = state.save.step;
    ui.mode('play');
    grab();
    state.running = true;
    cam.fresh = true;
    state.over = false;
    state.film = null;
    state.check = SPAWN[n];
    state.canTurn = n >= 1;
    for (let i = 0; i < 3; i++) if (n >= i + 2) world.cut[i] = 1;
    if (n >= 1) {
      companions.show('russ', g.above(2));
      companions.show('kiesel', g.above(2));
    }
    if (n >= 4 && (state.save.soul.memory.kind ?? 0) > 0) world.uLamp.value = 1;
    runner.place(state.check, n === 0 ? Math.PI / 2 : Math.PI);
    cam.yaw = S.yaw;
    companions.snap(S.pos, S.yaw);
    chapter(g).catch((e) => {
      console.error(e);
      ui.fail();
    });
  }
  function roam() {
    ui.mode('play');
    state.film = null;
    state.canTurn = true;
    state.over = false;
    runner.place(SPAWN[5], Math.PI / 2);
    cam.yaw = Math.PI / 2;
    cam.fresh = true;
    S.frozen = false;
    companions.snap(S.pos, S.yaw);
    grab();
  }
  const wipe = () => {
      keepLook();
      location.reload();
    },
    keepLook = () => {
      state.save = { ...fresh(), look: state.save.look };
      write(store, state.save);
    },
    openLook = (back) => {
      state.preview = true;
      ui.look(
        state.save.look,
        (look) => {
          state.save = { ...state.save, look };
          dressSoul();
        },
        (look) => {
          state.preview = false;
          keep({ look });
          ui.mode(back);
        },
      );
    };
  let sure = false;
  ui.bind({
    start: () => {
      if (state.save.step >= 5) keepLook();
      begin();
    },
    fresh: (b) => {
      if (!sure) {
        sure = true;
        b.textContent = L.restartSure;
        return;
      }
      wipe();
    },
    'open-look': () => openLook('title'),
    'pause-look': () => openLook('pause'),
    'pause-tech': () =>
      ui.forge(state.save.tech, (tech) => {
        keep({ tech });
        ui.mode('pause');
      }),
    go: resume,
    'pause-fresh': (b) => {
      if (!sure) {
        sure = true;
        b.textContent = L.restartSure;
        return;
      }
      wipe();
    },
    roam,
    again: wipe,
    sound: () => sound.toggle(),
  });
  sound.onChange((on) => document.querySelector('#sound').setAttribute('aria-pressed', on));
  hearInterface(sound, { key: 'KeyM' });
  createMixer(document.querySelector('#mixer'), sound, L.volume);
  for (const [id, a] of [
    ['p-hit', 'hit'],
    ['p-jump', 'jump'],
    ['p-dash', 'dash'],
    ['p-turn', 'turn'],
    ['p-tech', 'tech'],
  ])
    document.querySelector(`#${id}`).addEventListener('pointerdown', (e) => {
      e.preventDefault();
      act(a);
    });
  const pressed = { give: false, take: false };
  for (const k of ['give', 'take']) {
    const b = document.querySelector(`#b-${k}`);
    b.addEventListener('pointerdown', () => {
      pressed[k] = true;
    });
    for (const n of ['pointerup', 'pointerleave', 'pointercancel'])
      b.addEventListener(n, () => {
        pressed[k] = false;
      });
  }
  function prompts(dt) {
    let p = state.prompt;
    const pos = S.pos,
      close = (at, r) => {
        const q = Array.isArray(at) ? at : [at.pos.x, at.pos.y, at.pos.z];
        return Math.hypot(q[0] - pos.x, q[2] - pos.z) < r && Math.abs(q[1] - pos.y) < 4;
      };
    if (!p && !state.locked) {
      const k = foes.kneeling.find((f) => close(f, 3.6));
      if (k)
        p =
          state.auto?.foe === k
            ? state.auto
            : (state.auto = { foe: k, give: L.give, take: L.take, at: k, range: 3.6, hold: 0 });
      else if (state.save.taken > 0 && !foes.fighting && !state.over) {
        const i = [PLACE.seal1, PLACE.seal2, PLACE.home].findIndex((q, n) => world.cut[n] && close(q, 3));
        p =
          i < 0
            ? (state.auto = null)
            : state.auto?.undo
              ? state.auto
              : (state.auto = {
                  undo: true,
                  give: L.undo,
                  at: PLACE.seal1,
                  range: 1e9,
                  hold: 0,
                  place: [PLACE.seal1, PLACE.seal2, PLACE.home][i],
                });
      } else state.auto = null;
    }
    if (!p || !free() || (!p.undo && !close(p.at, p.range)) || S.down > 0) {
      ui.choice(null);
      S.kneel = false;
      return;
    }
    const keys =
        state.press ?? (pressed.give || input.on('KeyE') ? 'give' : pressed.take || input.on('KeyF') ? 'take' : null),
      which = keys && p[keys] ? keys : null;
    if (which !== p.which) p.hold = 0;
    p.which = which;
    p.hold = which ? p.hold + dt / HOLD : 0;
    S.kneel = !!which && S.state === 'ground';
    if (which && p.at && !p.undo) {
      const q = Array.isArray(p.at) ? { x: p.at[0], z: p.at[2] } : p.at.pos;
      S.turnTo = Math.atan2(q.x - pos.x, q.z - pos.z);
    } else S.turnTo = undefined;
    ui.choice(p);
    if (p.hold >= 1) {
      p.done = which;
      p.hold = 0;
      S.kneel = false;
      S.turnTo = undefined;
      ui.choice(null);
      if (p.foe) {
        state.auto = null;
        decide(p.foe, which === 'give');
      } else if (p.undo) {
        state.auto = null;
        const from = v.set(p.place[0], p.place[1] + 1.6, p.place[2]).clone();
        keep({ taken: state.save.taken - 1 });
        fate(true, 11, null, from);
      }
    }
  }
  function lights(dt) {
    const want = state.side === MOON ? 1 : 0;
    state.moon += clamp(want - state.moon, -dt / 0.42, dt / 0.42);
    if (state.dusk) {
      const d = (state.dusk.t += dt);
      if (d < 4.6) sunAt(lerp(SUN_UP, -0.13, smooth(0, 4.6, d)));
      else {
        if (!state.dusk.night) {
          state.dusk.night = true;
          state.side = MOON;
          state.moon = 1;
          cine.look.uFrom.value = cine.look.uTo.value = 1;
        }
        sunAt(lerp(-0.13, 0.34, smooth(4.6, 9.5, d)));
      }
    }
    state.eclipse = damp(state.eclipse, state.eclipseTo ?? 0, 0.8, dt);
    U.uMoon.value = state.moon;
    U.uEclipse.value = state.eclipse;
    const a = LIGHT.sonne,
      b = LIGHT.mond,
      k = state.moon,
      e = state.eclipse,
      up = smooth(-0.06, 0.13, U.uSun.value.y),
      mixIn = (c, p, q) => c.set(p).lerp(w2.set(q), k);
    mixIn(sun.color, a.sun, b.sun).lerp(w2.set(STAGE.eclipse.sun), e);
    sun.intensity = lerp(a.power, b.power, k) * up * (1 - 0.62 * e);
    mixIn(hemi.color, a.sky, b.sky).lerp(w2.set(STAGE.eclipse.sky), e);
    mixIn(hemi.groundColor, a.ground, b.ground).lerp(w2.set(STAGE.eclipse.ground), e);
    hemi.intensity = lerp(a.hemi, b.hemi, k) * (0.55 + 0.45 * up) * (1 - 0.35 * e);
    mixIn(fill.color, a.fill, b.fill);
    fill.intensity = lerp(a.fillPower, b.fillPower, k) * (1 - 0.4 * e);
    mixIn(world.stage.land.water.material.uniforms.uSky.value, a.water, b.water);
    const c = state.film ? cam.look : S.pos;
    sun.target.position.copy(c);
    sun.position.copy(U.uSun.value).multiplyScalar(70).add(c);
    fill.target.position.copy(c);
    fill.position.copy(camera.position).add(w.set(0, 3, 0));
  }
  const w2 = new THREE.Color();
  function blocked(x, y, z, dx, dy, dz, want) {
    for (let q = 0.5; q <= want; q += 0.25)
      if (world.solids.top(x + dx * q, z + dz * q, y + dy * q) > y + dy * q - 0.28) return Math.max(0.8, q - 0.35);
    return want;
  }
  function look(dt) {
    const wide = innerWidth > innerHeight,
      mode = document.body.dataset.mode;
    let fov = 58;
    const P = S.pos;
    if (state.preview) {
      S.turnTo = 0.5;
      cam.pos.set(P.x + (wide ? 0.55 : 0), P.y + 1.15, P.z + 3);
      cam.look.set(P.x + (wide ? 0.75 : 0), P.y + (wide ? 0.95 : 0.5), P.z);
      fov = wide ? 40 : 58;
      cam.fresh = true;
    } else if (mode === 'title') {
      const t = state.clock * 0.05;
      cam.pos.set(P.x - 1.5 + Math.sin(t) * 0.4, P.y + 0.75, P.z + 4.4);
      cam.look.set(P.x + (wide ? -0.35 : 0.5), P.y + 1.9, P.z - 2);
      fov = wide ? 50 : 66;
      cam.fresh = true;
    } else if (state.film) {
      const f = state.film;
      f.t += dt;
      const k = smooth(0, f.dur, f.t);
      cam.pos.lerpVectors(v.set(...f.from), w.set(...f.to), k);
      if (f.look === 'hero') cam.look.copy(P).setY(P.y + 1);
      else cam.look.lerpVectors(v.set(...f.look), w.set(...(f.lookTo ?? f.look)), k);
      fov = f.fov ?? 50;
      if (!wide) fov *= 1.3;
      cam.fresh = true;
    } else if (state.shot) {
      const s = state.shot;
      v.set(...s.l);
      w.set(...s.p).sub(v);
      const l = w.length();
      w.divideScalar(l);
      const d = v.distanceTo(P) < 4 ? blocked(v.x, v.y, v.z, w.x, w.y, w.z, l) : l;
      cam.pos.copy(v).addScaledVector(w, d);
      cam.look.copy(v);
      fov = s.fov * (wide ? 1 : 1.35);
      cam.fresh = true;
    } else {
      const target = foes.nearest(P, 16);
      if (target && input.s.idle > 1.1 && (touch || input.s.loose))
        cam.yaw += angle(Math.atan2(target.pos.x - P.x, target.pos.z - P.z) - cam.yaw) * (1 - Math.exp(-2.4 * dt));
      else if (input.s.idle > 1.6 && S.speed > 5 && S.state !== 'climb')
        cam.yaw += angle(S.yaw - cam.yaw) * (1 - Math.exp(-1.3 * dt)) * (state.lastMove?.y > -0.3 ? 1 : 0);
      const big = foes.active.some((f) => f.boss),
        want = (big ? 7.2 : foes.fighting ? 6 : 5) + S.speed * 0.09,
        cp = Math.cos(cam.pitch),
        dx = -Math.sin(cam.yaw) * cp,
        dy = Math.sin(cam.pitch),
        dz = -Math.cos(cam.yaw) * cp;
      w.set(P.x - Math.cos(cam.yaw) * 0.5, P.y + 1.5, P.z + Math.sin(cam.yaw) * 0.5);
      const d = blocked(w.x, w.y, w.z, dx, dy, dz, want);
      if (cam.fresh) {
        cam.look.copy(w);
        cam.dist = d;
        cam.fresh = false;
      } else {
        cam.dist = damp(cam.dist, d, d < cam.dist ? 20 : 4, dt);
        cam.look.x = damp(cam.look.x, w.x, 16, dt);
        cam.look.z = damp(cam.look.z, w.z, 16, dt);
        cam.look.y = damp(cam.look.y, w.y, S.state === 'ground' ? 8 : 6, dt);
      }
      cam.pos.set(cam.look.x + dx * cam.dist, cam.look.y + dy * cam.dist, cam.look.z + dz * cam.dist);
      cam.pos.y = Math.max(cam.pos.y, world.solids.top(cam.pos.x, cam.pos.z, cam.look.y) + 0.25);
      fov = (wide ? 56 : 72) + (calm ? 0 : clamp((S.speed - 7) / 10) * 9);
    }
    cam.fov = cam.fresh ? fov : damp(cam.fov, fov, 5, dt);
    camera.position.copy(cam.pos);
    if (state.shake > 0.01)
      camera.position.add(
        v.set(Math.sin(state.clock * 61), Math.sin(state.clock * 73), 0).multiplyScalar(state.shake * 0.2),
      );
    camera.up.set(0, 1, 0);
    camera.fov = cam.fov;
    camera.lookAt(cam.look);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  const project = (x, y, z) => {
    v.set(x, y, z).project(camera);
    return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight, nx: v.x, ny: v.y, back: v.z > 1 };
  };
  function hud(dt) {
    document.body.dataset.film = !!state.film;
    ui.side(state.side);
    ui.tick(dt, {
      life: F.life,
      energy: F.energy,
      tech: state.save.tech,
      way: sideOf(state.save.soul.value),
      grab: !touch && !testing && free() && !input.s.loose && document.pointerLockElement !== canvas && state.clock > 2,
    });
    const list = [];
    if (free())
      for (const f of foes.pool)
        if (foes.open(f)) {
          const q = project(f.pos.x, f.pos.y + 2.75, f.pos.z);
          if (f.boss || (!q.back && f.pos.distanceTo(S.pos) < 30))
            list.push({
              id: f.id,
              boss: f.boss,
              x: q.x,
              y: q.y,
              body: f.rules.body / f.rules.maxBody,
              mind: f.rules.mind / f.rules.maxMind,
            });
        }
    ui.foes(list);
    let m = null;
    const at = state.goal;
    if (at && free() && !(at.pos && foes.open(at))) {
      const t = Array.isArray(at) ? { x: at[0], y: at[1], z: at[2] } : at.pos,
        q = project(t.x, t.y + 2.6, t.z),
        d = Math.round(Math.hypot(t.x - S.pos.x, t.z - S.pos.z));
      let { nx, ny } = q;
      if (q.back) {
        nx = -nx;
        ny = -0.8;
      }
      const k = Math.max(Math.abs(nx) / 0.88, Math.abs(ny) / 0.74, q.back ? 1.0001 : 0),
        edge = k > 1;
      if (edge) {
        nx /= k;
        ny /= k;
      }
      if (d > 3)
        m = { x: ((nx + 1) / 2) * innerWidth, y: ((1 - ny) / 2) * innerHeight, d, edge, a: Math.atan2(nx, ny) };
    }
    ui.marker(m);
  }
  function rescue(dt) {
    // Fall and defeat
    if (S.down > 0) {
      state.fallen += dt;
      if (state.fallen > 1.5) state.fadeTo = 1;
      if (state.fallen > 2.3) {
        runner.place(state.check, state.over ? undefined : S.yaw);
        fight.revive();
        foes.reset();
        keeper.reset();
        shots.clearOrbs();
        companions.snap(S.pos, S.yaw);
        cam.fresh = true;
        state.fadeTo = 0;
        state.fallen = 0;
        keep({ falls: state.save.falls + 1 });
        ui.tip('fall', 3);
      }
    }
    const [x, y, z] = PLACE.arena;
    if (state.check[1] > 80 && S.pos.y < y - 9 && S.down <= 0) {
      runner.place([x, y, z + 6], Math.PI);
      cam.fresh = true;
      blink();
      fight.hurt(10);
    }
  }
  function step(real) {
    state.clock += real;
    let dt = real;
    if (state.stop > 0) {
      state.stop -= real;
      dt *= 0.04;
    } else if (state.slow) {
      state.slow.t -= real;
      dt *= state.slow.k;
      if (state.slow.t <= 0) state.slow = null;
    }
    const paused = ['pause', 'forge'].includes(document.body.dataset.mode);
    if (paused) {
      dt = 0;
    }
    U.uTime.value += dt;
    state.sinceTurn += real;
    const i = input.read(real);
    state.lastMove = free() ? i : { x: 0, y: 0 };
    if (free()) {
      cam.yaw -= i.dx;
      cam.pitch = clamp(cam.pitch + i.dy, -0.5, 1.2);
      if (state.running) state.save.time += real;
    }
    if (dt > 0) {
      prompts(dt);
      if (S.turnTo !== undefined) S.yaw += angle(S.turnTo - S.yaw) * (1 - Math.exp(-7 * dt));
      fight.update(dt, free() && (input.s.fire || input.on('KeyJ')));
      runner.step(dt, state.lastMove, cam.yaw, foes.fighting);
      foes.update(dt, S);
      const boss = foes.pool.find((f) => f.boss && f.mode !== 'off');
      keeper.update(dt, boss, S);
      shots.update(dt, foes, S.pos);
      if (boss && foes.open(boss) && !boss.hold && state.save.given > 0 && !S.frozen) {
        state.ally -= dt;
        if (state.ally < 0) {
          state.ally = 9 / Math.min(5, state.save.given);
          shots.crane(
            v
              .copy(S.pos)
              .setY(S.pos.y + 3)
              .clone(),
            new THREE.Vector3(0, 14, 0),
            {
              target: boss,
              dmg: 6,
              both: true,
              side: state.side,
              tones: STAGE.strikeTones,
              turn: 4,
              life: 4,
              size: 0.9,
            },
          );
        }
      }
      if (state.follow) {
        const c = spirits.child,
          d = Math.hypot(S.pos.x - c.pos.x, S.pos.z - c.pos.z);
        if (state.side === MOON && d > 1.8) {
          const k = Math.min(1, (Math.min(9, d * 2.4) * dt) / d);
          c.pos.x += (S.pos.x - c.pos.x) * k;
          c.pos.z += (S.pos.z - c.pos.z) * k;
          c.pos.y = damp(c.pos.y, world.ground(c.pos.x, c.pos.z, c.pos.y + 1) + 1.1, 8, dt);
          c.m.rotation.y = Math.atan2(S.pos.x - c.pos.x, S.pos.z - c.pos.z);
        }
      }
      world.update(dt);
      dust.update(dt);
    }
    if (S.lift > 0) runner.S.frozen = true;
    companions.update(
      real,
      S,
      state.shot ? cam.pos : (foes.nearest(S.pos, 14)?.pos ?? null),
      foes.fighting && !state.shot,
      !!state.shot,
    );
    spirits.update(real, state.moon);
    rescue(dt);
    lights(real);
    look(real);
    fx.update(dt, camera);
    hud(real);
    const l = cine.look;
    if (state.wave >= 0) {
      state.wave += real * (26 + state.wave * 3.2);
      if (state.wave > 420) {
        state.wave = -1;
      }
    }
    l.uWave.value = state.wave;
    state.shake = damp(state.shake, 0, 7, real);
    state.flash = damp(state.flash, 0, 9, real);
    state.ink = Math.max(0, state.ink - real);
    l.uFlash.value = state.flash;
    l.uInk.value = state.ink > 0 ? 1 : 0;
    l.uHurt.value = Math.max(F.hurtFlash * 0.55, F.life < 30 && playing() ? 0.28 : 0);
    l.uRush.value = calm ? 0 : damp(l.uRush.value, S.dash > 0 ? 0.7 : clamp((S.speed - 11) / 10) * 0.4, 9, real);
    state.fade = damp(state.fade, state.fadeTo, 6, real);
    l.uFade.value = state.fade;
    state.bars = damp(state.bars, state.film || (state.shot && innerWidth > innerHeight) ? 1 : 0, 9, real);
    l.uBars.value = state.bars > 0.5 && innerWidth > innerHeight ? 1 : 0;
    if (F.nudge) F.nudge = 0;
    glass?.update(real, { moon: state.moon, sunAt: { x: cine.sunAt.x - 0.5, y: cine.sunAt.y - 0.5 } });
    sound.scene(real, {
      music: mood(real, {
        title: document.body.dataset.mode === 'title',
        ended: document.body.dataset.mode === 'end',
        boss: foes.pool.some((f) => f.boss && (foes.open(f) || f.mode === 'rise')),
        fighting: foes.fighting,
      }),
      side: state.side,
      speed: S.speed,
      camera,
      night: state.moon,
      calm: !foes.fighting,
    });
    for (const q of [...waiters])
      if (q.test()) {
        waiters.splice(waiters.indexOf(q), 1);
        q.done();
      }
  }
  // Draw everything once, including hidden things: otherwise the game stutters the first time each figure and effect appears.
  function warm() {
    renderer.shadowMap.needsUpdate = true;
    const kept = [];
    scene.traverse((o) => {
      kept.push([o, o.visible, o.frustumCulled]);
      o.visible = true;
      o.frustumCulled = false;
    });
    cine.render();
    for (const [o, visible, culled] of kept) {
      o.visible = visible;
      o.frustumCulled = culled;
    }
    cine.render();
  }
  // Refresh shadows every other frame, and only from nearby roofs: halves the most expensive GPU item.
  const farCasters = [];
  scene.traverse((o) => {
    if (o.isInstancedMesh && o.castShadow && o.count > 200) {
      o.computeBoundingSphere();
      farCasters.push(o);
    }
  });
  renderer.shadowMap.autoUpdate = false;
  let odd = false;
  function shadows() {
    odd = !odd;
    if (!odd && !cam.fresh) return;
    renderer.shadowMap.needsUpdate = true;
    for (const o of farCasters)
      o.castShadow =
        v.copy(o.boundingSphere.center).applyMatrix4(o.matrixWorld).distanceTo(sun.target.position) <
        o.boundingSphere.radius + 34;
  }
  let ratio = Math.min(devicePixelRatio, touch ? 1.3 : 1.6),
    manual = false,
    last = 0,
    n = 0,
    sum = 0,
    before = 0,
    settled = false;
  const resize = () => {
    renderer.setPixelRatio(ratio);
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    cine.resize(innerWidth, innerHeight, ratio);
    dust.uScale.value = (innerHeight * ratio) / (2 * Math.tan((58 * Math.PI) / 360));
  };
  addEventListener('resize', resize);
  resize();
  runner.place(PLACE.start, Math.atan2(0.36, -0.9) - 0.5);
  if (state.save.step >= 5 && state.save.taken > state.save.given) state.eclipseTo = 0;
  ui.title(state.save.step > 0 && state.save.step < 5);
  step(STEP);
  warm();
  ui.load(1);
  await tickOver();
  ui.mode('title');
  renderer.setAnimationLoop((ts) => {
    const real = Math.min(0.5, (ts - last) / 1000);
    last = ts;
    if (manual || document.hidden) return;
    step(clamp(real, 0.001, 0.05));
    shadows();
    cine.render();
    if (real > 0.12 || settled) return;
    sum += real;
    if (++n >= 90) {
      const mean = sum / n;
      n = sum = 0;
      if (before && mean > before.mean * 0.93) {
        ratio = before.ratio;
        settled = true;
        resize();
      } else if (mean > 1 / 48 && ratio > 0.75) {
        before = { mean, ratio };
        ratio = Math.max(0.75, ratio * 0.8);
        resize();
      } else before = 0;
    }
  }); // if lower resolution gains nothing, the image stays sharp
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      sound.suspend();
      input.clear();
    } else sound.resume();
  });
  if (testing) {
    window.G = {
      sound,
      THREE,
      S,
      F,
      U,
      state,
      cam,
      camera,
      renderer,
      cine,
      runner,
      foes,
      fight,
      shots,
      fx,
      world,
      input,
      ui,
      companions,
      spirits,
      keeper,
      begin,
      act,
      step,
      keep,
      PLACE,
      ARENA_R,
      SILVER,
      EMBER,
      render: () => {
        shadows();
        cine.render();
      },
      manual: (m) => {
        manual = m;
      },
      V3,
    };
    await import('../dev/chapter.js');
  }
}
main().catch((e) => {
  console.error(e);
  ui.fail();
});
