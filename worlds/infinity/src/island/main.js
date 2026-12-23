// Infinity, the open world: builds the island and the figures and runs the clock.
import * as THREE from 'three';
import { U } from '../toon.js';
import { clamp, damp, angle } from '../noise.js';
import { createDust } from '../fx.js';
import { createInput } from '../input.js';
import { createSound } from '../audio/index.js';
import { createMood } from '../audio/mood.js';
import { createMixer, hearInterface } from '../audio/interface.js';
import { loadClips } from '../rpg/clips.js';
import { createHero } from '../rpg/hero.js';
import { deed, sideOf } from '../rpg/soul.js';
import * as person from '../rpg/save.js';
import { SUN, MOON, other } from '../rpg/rules.js';
import { wearOutfit, LOOK } from '../scene/dress.js';
import { makeEcho } from '../scene/foe.js';
import { createEffects } from '../chapter/effects.js';
import { createShots } from '../chapter/projectiles.js';
import { createFoes } from '../chapter/foes.js';
import { createKeeper } from '../chapter/keeper.js';
import { createRunner, RUN } from '../chapter/runner.js';
import { createFight } from '../chapter/combat.js';
import { createCompanions, createSpirits } from '../chapter/companions.js';
import { createUi, helpLine } from '../chapter/ui.js';
import { count, showCount } from '../../../../assets/counter.js';
import { GOLD, SILVER } from '../palette/chapter.js';
import { HALF, WATER, SUN_DIR, PLACE } from './terrain.js';
import { loadLand, landTextures, createGround, createWater, createSolids } from './ground.js';
import { createSky } from './sky.js';
import { createPicture } from './picture.js';
import { createGlass } from '../glass/index.js';
import { createForest, createGrass, createRocks } from './plants.js';
import { createPlaces } from './places.js';
import { createShrines, createRifts, createWinds, createCranes, craneSpots, createGlider } from './signs.js';
import { createAdventure } from './adventure.js';
import { createCamera } from './camera.js';
import { createMap } from './map.js';
import { createLights } from './lights.js';
import { loadModel, createCast } from './cast.js';
import { createShadow } from './shadow.js';
import { createProps } from './props.js';
import { createStory } from './director.js';
import { createWardrobe } from './wardrobe.js';
import { createDoubles } from './doubles.js';
import { createSkills } from './skill-effects.js';
import { createFinds } from './finds.js';
import { createMenu } from './menu.js';
import { createPad, GLYPHS } from './pad.js';
import { FORMS, SELF, unlocked } from './outfits.js';
import { stepIndex, stepsOf, FORK } from './steps.js';
import { RARE, BAG_MAX, worth } from './loot.js';
import { NODES } from './skills.js';
import { address } from './look.js';
import * as stand from './save.js';
import { TOUGH_BOSS, hardness } from './save.js';
import { T, lang } from './texts.js';
import { LIGHT_COLORS } from '../palette/light.js';

// ---- Constants and page setup
const FOES = 4,
  HOLD = 0.85,
  STEP = 1 / 60,
  FLOW_AFTER = 0.9,
  FLOW_TIME = 1.4,
  FLOW_RUN = 18.5,
  STONE_LEVEL = 85, // above this the mountains are bare rock
  SAND_LEVEL = 1.6,
  FIRST_RIFTS = ['wiese', 'bambus'],
  LEGEND = {
    wiese: [
      'mira',
      [
        ['fan', 'slash', 'fan'],
        ['rain', 'fan', 'slash'],
      ],
      LIGHT_COLORS.tone.ember,
    ],
    bambus: [
      'niemand',
      [
        ['cut', 'leap'],
        ['cut', 'leap', 'cut', 'fan'],
      ],
      LIGHT_COLORS.tone.jade,
    ],
    pfeiler: [
      'kiran',
      [
        ['slash', 'fan', 'slash'],
        ['slash', 'slash', 'fan', 'leap'],
      ],
      LIGHT_COLORS.tone.gold,
    ],
    tore: [
      'goran',
      [
        ['leap', 'fan', 'leap'],
        ['leap', 'rain', 'leap', 'cut'],
      ],
      LIGHT_COLORS.tone.amber,
    ],
  },
  $ = (s) => document.querySelector(s);
const LORD = LIGHT_COLORS.lord;
const params = new URLSearchParams(location.search),
  testing = params.has('test'),
  touch = matchMedia('(pointer:coarse)').matches,
  calm = matchMedia('(prefers-reduced-motion:reduce)').matches,
  breathe = () => new Promise((r) => setTimeout(r, 0));
document.body.dataset.touch = touch;
const ui = createUi({ touch, text: T });

async function main() {
  // ---- Renderer and saved state
  const canvas = $('#view'),
    renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.info.autoReset = false;
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(58, 1, 0.2, 3200),
    store = testing ? { getItem: () => null, setItem() {} } : stand.openStore();
  U.uSun.value.set(...SUN_DIR).normalize();
  U.uWind.value = 0.45;
  const state = {
      save: person.load(store) ?? person.fresh(),
      isle: stand.load(store) ?? stand.fresh(),
      side: SUN,
      canTurn: true,
      sinceTurn: 9,
      clock: 0,
      shake: 0,
      stop: 0,
      slow: null,
      flash: 0,
      ink: 0,
      circle: null,
      film: null,
      shot: null,
      moon: 0,
      wave: -1,
      running: false,
      fallen: 0,
      fade: 1,
      fadeTo: 0,
      flow: 0,
      ally: 3,
      power: 1,
      gloom: 0,
      spot: null,
    },
    waiters = [];
  const get = () => state.isle,
    keep = (patch) => {
      state.isle = { ...state.isle, ...patch };
      state.power = stand.powerOf(state.isle.xp);
      stand.write(store, state.isle);
    },
    keepPerson = (patch) => {
      state.save = { ...state.save, ...patch };
      person.write(store, state.save);
    };
  state.power = stand.powerOf(state.isle.xp);

  // ---- World
  ui.load(0.04);
  const landing = loadLand((d) => ui.load(0.04 + d * 0.3)),
    clips = await loadClips(),
    land = await landing,
    tex = landTextures(land),
    solids = createSolids(land.ground);
  const ground = createGround(scene, tex),
    water = createWater(scene, tex);
  createSky(scene);
  ui.load(0.4);
  await breathe();
  const places = createPlaces(scene, solids, land.trees);
  createRocks(scene, land, solids);
  ui.load(0.5);
  await breathe();
  const forest = createForest(scene, renderer, land.trees, solids),
    grass = [
      createGrass(scene, tex, { count: touch ? 18000 : 62000, reach: 34, blade: 1 }),
      createGrass(scene, tex, { count: touch ? 10000 : 42000, reach: 105, blade: 1.7, inner: 27 }),
      createGrass(scene, tex, { count: touch ? 6000 : 22000, reach: 55, blade: 1, bloom: true }),
    ];
  ui.load(0.58);
  await breathe();
  const shrines = createShrines(scene, solids),
    rifts = createRifts(scene, land.ground),
    winds = createWinds(scene, land.ground),
    cranes = createCranes(scene, craneSpots(solids, places)),
    glider = createGlider(scene),
    lights = createLights(scene, { touch, forest, grass });
  for (const s of shrines) s.lit = get().shrines.includes(s.id);
  for (const r of rifts)
    if (get().rifts.includes(r.id)) {
      r.open = false;
      r.uOpen.value = 0;
    }
  for (const i of get().cranes) if (i < cranes.spots.length) cranes.taken.add(i);

  // ---- Characters
  const model = await loadModel(),
    hero = await createHero(clips, model.full);
  model.keep(hero);
  const wardrobe = createWardrobe(hero, wearOutfit(hero, LOOK)),
    outfit = wardrobe.outfit,
    doubles = createDoubles(hero.vrm.scene, 7),
    shadows = [1.15, -1.3].map((turn) => createShadow(hero, solids, turn)),
    another = async () => {
      const h = await createHero(clips, model.light);
      model.share(h);
      return h;
    };
  shadows[1].on = false;
  scene.add(hero.root);
  ui.load(0.64);
  // ---- Effects, movement, combat and enemies
  const dust = createDust(scene),
    fx = createEffects(scene),
    sound = createSound({ remember: !testing }),
    mood = createMood(),
    glass = createGlass(renderer, { calm }),
    picture = createPicture(renderer, scene, camera, { samples: touch ? 0 : 4, glass }),
    v = new THREE.Vector3(),
    w = new THREE.Vector3();
  const foot = (x, y, z, kind) => {
    const n = { step: state.flow > 0.6 ? 4 : 2, jump: 9, land: 14, splash: 7 }[kind],
      wet = kind === 'splash' || y <= WATER + 0.05;
    if (wet) water.ripple(x, z, kind === 'step' ? 0.6 : 1);
    for (let i = 0; i < n; i++) {
      const s = kind === 'step' ? 0.9 : 3;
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
        color: state.side === MOON ? LIGHT_COLORS.dust.moon : wet ? LIGHT_COLORS.dust.wet : LIGHT_COLORS.dust.dry,
        a: 0.6,
      });
    }
  };
  /** What is under her feet: decides how steps and landings sound. */
  const surfaceAt = ({ x, z, y }) => {
    if (y > solids.ground(x, z) + 0.3)
      return Math.hypot(x - PLACE.hafen.x, z - PLACE.hafen.z) < PLACE.hafen.r ? 'roof' : 'wood';
    if (y > STONE_LEVEL || Math.hypot(x - PLACE.hafen.x, z - PLACE.hafen.z) < PLACE.hafen.r) return 'stone';
    return y < SAND_LEVEL ? 'earth' : 'grass';
  };
  const runner = createRunner({
      solids,
      hero,
      outfit,
      foot,
      sound,
      ground: surfaceAt,
      limit: HALF - 24,
      pace: () => (RUN + state.flow * (FLOW_RUN - RUN)) * (state.pace ?? 1),
    }),
    S = runner.S,
    shots = createShots(scene, fx, {
      struck: (...a) => fight.struck(...a),
      touched: (o) => fight.attacked(o.from, o.dmg * hardness(quest.level())),
    });
  const foes = createFoes({
    solids,
    fx,
    shots,
    state,
    sound,
    hooks: {
      attack: (f, d) => fight.attacked(f, d * hardness(quest.level())),
      down: (f) => {
        fight.slow(0.6, 0.3);
        fight.shake(0.35);
        state.ink = calm ? 0 : 0.07;
        quest.down(f);
        finds.drop(f.boss ? 'boss' : 'echo', f.pos);
        if (f.boss) finds.drop('boss', f.pos);
      },
    },
  });
  const turned = () => {
      state.wave = 0;
      const l = picture.look;
      l.uWaveAt.value.copy(S.pos);
      l.uFrom.value = l.uTo.value;
      l.uTo.value = state.side === MOON ? 1 : 0;
    },
    fight = createFight({ runner, foes, shots, fx, state, sound, ui, turned, calm }),
    F = fight.F,
    arena = { at: [0, 0, 0], r: 25, half: null },
    keeper = createKeeper({
      fx,
      shots,
      state,
      sound,
      world: null,
      arena,
      hooks: {
        attack: (f, d) => fight.attacked(f, d * hardness(quest.level())),
        burn() {},
        shake: fight.shake,
        tip() {},
      },
    });
  for (let i = 0; i < FOES; i++) {
    const h = await another();
    scene.add(h.root);
    foes.add(h, makeEcho(h), { id: i });
    ui.load(0.66 + i * 0.03);
  }
  {
    const h = await another();
    scene.add(h.root);
    foes.add(
      h,
      makeEcho(h, {
        look: LORD,
        face: LIGHT_COLORS.lordEcho.face,
        horn: LIGHT_COLORS.lordEcho.horn,
        ragColor: LIGHT_COLORS.lordEcho.rag,
        skin: LIGHT_COLORS.lordEcho.skin,
        collar: LIGHT_COLORS.lordEcho.collar,
        glow: LIGHT_COLORS.lordEcho.glow,
        halo: true,
        size: 1.95,
      }),
      { id: 'lord', boss: true, big: 1.45, brain: keeper.brain },
    );
    ui.load(0.8);
  }
  const skills = createSkills({
    scene,
    S,
    F,
    state,
    foes,
    fight,
    fx,
    shots,
    solids,
    sound,
    doubles,
    runner,
    get,
    calm,
    tip: (k) => ui.tip(k, 1.6),
  });
  const companions = createCompanions(scene, solids),
    spirits = createSpirits(scene),
    input = createInput(canvas, (a) => act(a), {
      map: {
        Space: 'jump',
        KeyM: 'map',
        KeyN: 'sound',
        KeyQ: 'turn',
        KeyR: 'tech',
        ShiftLeft: 'dash',
        ShiftRight: 'dash',
        KeyJ: 'hit',
        Escape: 'pause',
        KeyP: 'pause',
        Digit1: 'skill0',
        Digit2: 'skill1',
        Digit3: 'skill2',
        Digit4: 'skill3',
        KeyT: 'wheel',
        KeyK: 'koennen',
        KeyB: 'beute',
        KeyC: 'figur',
        KeyX: 'formNext',
      },
      left: 'hit',
      right: 'turn',
    }),
    pressed = { jump: false, give: false, take: false };
  Object.assign(companions.list.russ, { off: [1.7, 2.2, 0.6], scale: 0.6 });
  Object.assign(companions.list.kiesel, { off: [-1.7, 1.95, 0.5], scale: 0.6 });
  const cast = await createCast({
      scene,
      forms: FORMS,
      make: another,
      solids,
      S,
      camera,
      foes,
      fx,
      brain: keeper.brain,
      step: async (d) => {
        ui.load(0.8 + d * 0.18);
        await breathe();
      },
    }),
    props = createProps(scene, solids);
  const view = createCamera(camera, { solids, S, foes, state, input, touch, calm }),
    cam = view.cam;

  // ---- Controls
  const mode = () => document.body.dataset.mode,
    playing = () => mode() === 'play',
    free = () => playing() && !ui.talking && !state.film && !state.asking;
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
    },
    resume = () => {
      ui.mode('play');
      input.clear();
      grab();
    };
  function act(a) {
    if (a === 'sound') {
      sound.toggle();
      return;
    }
    if (a === 'map') {
      if (free()) openMap();
      else if (mode() === 'map') resume();
      return;
    }
    if (a === 'pause') {
      if (playing()) pause();
      else if (['pause', 'map'].includes(mode())) resume();
      else if (mode() === 'rolle') closeRole();
      return;
    }
    if (menu.tabs.includes(a)) {
      if (free()) openRole(a);
      else if (mode() === 'rolle' && !menu.M.creating) {
        if (menu.M.tab === a) closeRole();
        else menu.show(a);
      }
      return;
    }
    if (a === 'grab') {
      if (playing()) grab();
      return;
    }
    if (!free()) return;
    if (a === 'jump') S.buffer = 0.14;
    else if (a === 'hit') fight.press();
    else if (a === 'dash') {
      const i = state.lastMove;
      if (S.glide) S.glide = false;
      runner.dash(i && Math.hypot(i.x, i.y) > 0.3 ? cam.yaw - Math.atan2(i.x, i.y) : undefined);
    } else if (a === 'turn') fight.turn();
    else if (a === 'tech') fight.technique();
    else if (a.startsWith('skill')) skills.use(Number(a[5]));
    else if (a === 'wheel') {
      if (menu.wheelOpen()) {
        pad.wheel = pad.on && pad.held.give;
        if (!calm) fight.slow(9, 0.25);
      } else ui.tip('alone', 3);
    } else if (a === 'formNext' || a === 'formPrev') {
      const l = unlocked(get()),
        i = l.indexOf(get().form);
      if (l.length > 1) become(l[(i + (a === 'formNext' ? 1 : -1) + l.length) % l.length]);
      else ui.tip('alone', 3);
    }
  }
  function pause() {
    ui.mode('pause');
    $('#saved').textContent = state.stored === false ? T.unsaved : T.saved;
    unsure();
    $('#pause-other').hidden = !get().ende;
    $('#pause-tech').hidden = !state.save.tech;
    release();
  }
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement) return;
    if (state.letGo) {
      state.letGo = false;
      return;
    }
    if (free()) pause();
  });
  const until = (test) => new Promise((done) => waiters.push({ test, done })),
    wait = (t) => {
      const end = state.clock + t;
      return until(() => state.clock >= end);
    };
  // ---- Dialogue scenes
  const talkShot = () => {
    const p = S.pos,
      a = cam.yaw + Math.PI + 0.45;
    S.turnTo = a;
    return { p: [p.x + Math.sin(a) * 3.6, p.y + 1.6, p.z + Math.cos(a) * 3.6], l: [p.x, p.y + 1.35, p.z], fov: 46 };
  };
  /** Speakers stand in a half circle in front of the hero; anyone standing further away at their own spot is filmed there. */
  function gather(lines) {
    const ids = [...new Set(lines.map((l) => l[0]))].filter((id) => cast.list[id]),
      here = ids.filter((id) => cast.list[id].mode === 'stand' && cast.list[id].pos.distanceTo(S.pos) < 9),
      mid = here.length
        ? Math.atan2(
            here.reduce((s, id) => s + cast.list[id].pos.x, 0) / here.length - S.pos.x,
            here.reduce((s, id) => s + cast.list[id].pos.z, 0) / here.length - S.pos.z,
          )
        : S.yaw,
      come = ids.filter((id) => cast.list[id].mode !== 'stand' || cast.list[id].pos.distanceTo(S.pos) > 90);
    come.forEach((id, i) => {
      const p = cast.list[id],
        a = mid + (here.length ? (i % 2 ? -1 : 1) * (0.75 + 0.5 * (i >> 1)) : (i - (come.length - 1) / 2) * 0.75);
      p.pos.set(...cast.near(a, 3));
      p.hop = null;
      p.speed = 0;
      if (p.mode === 'away') p.mode = 'stand';
    });
    for (const p of cast.team()) p.still = true;
    for (const id of ids) {
      const p = cast.list[id];
      p.face = Math.atan2(S.pos.x - p.pos.x, S.pos.z - p.pos.z);
    }
    return { ids, mid };
  }
  const personShot = (p, n) => {
    const a = Math.atan2(S.pos.x - p.pos.x, S.pos.z - p.pos.z) + (n % 2 ? 0.5 : -0.42),
      k = p.size,
      low = p.clip === 'Fixing_Kneeling' ? 0.62 : 1;
    return {
      p: [p.pos.x + Math.sin(a) * 2.35 * k, p.pos.y + 1.45 * k * low, p.pos.z + Math.cos(a) * 2.35 * k],
      l: [p.pos.x, p.pos.y + 1.24 * k * low, p.pos.z],
      fov: 40,
    };
  };
  async function say(key) {
    const lines = T.talk[key],
      { ids, mid } = gather(lines);
    S.frozen = true;
    S.glide = false;
    input.clear();
    let n = 0;
    for (const [who, text, mood] of lines) {
      const p = cast.list[who];
      companions.talk(who);
      for (const id of ids) {
        const q = cast.list[id];
        if (q.clip !== 'Fixing_Kneeling') q.clip = id === who ? 'Idle_Talking_Loop' : null;
        q.mood = id === who && mood ? { [mood]: 0.85 } : null;
      }
      S.mood = who === 'ich' && mood ? { [mood]: 0.8 } : {};
      if (p) state.shot = personShot(p, n++);
      else if (ids.length) {
        S.turnTo = mid;
        const a = mid + 0.62,
          q = S.pos;
        state.shot = {
          p: [q.x + Math.sin(a) * 2.9, q.y + 1.5, q.z + Math.cos(a) * 2.9],
          l: [q.x, q.y + 1.3, q.z],
          fov: 44,
        };
      } else state.shot = talkShot();
      sound.play('talk', { who });
      if (testing && !params.has('talk')) await wait(0.05);
      else await ui.say(who, address(text, get().figure.call), state.save.look.name);
    }
    ui.hush();
    for (const p of Object.values(cast.list)) {
      p.still = false;
      p.mood = null;
      if (p.clip === 'Idle_Talking_Loop') p.clip = null;
    }
    state.shot = null;
    S.mood = {};
    S.turnTo = undefined;
    S.frozen = false;
    cam.fresh = true;
  }
  const banner = (text) => {
      const b = $('#banner');
      b.textContent = text ?? '';
      b.classList.toggle('on', !!text);
    },
    announce = (text) => {
      const b = $('#place');
      b.textContent = text;
      b.classList.remove('on');
      void b.offsetWidth;
      b.classList.add('on');
    };
  function forge() {
    return new Promise((done) => {
      if (testing && !params.has('talk')) {
        keepPerson({ tech: { body: 'glut', spirit: 'drache', name: '' } });
        done();
        return;
      }
      release();
      ui.forge(state.save.tech, (tech) => {
        keepPerson({ tech });
        resume();
        done();
      });
    });
  }

  // ---- Deeds: give back or devour
  /** What the soul's path changes on the player's figure: the scarf turns light or dark, the eyes glow. */
  function dress() {
    const { value } = state.save.soul,
      k = clamp(Math.abs(value) / 70) * 0.75;
    S.size = wardrobe.wear(get().form, get().figure, (base) => ({
      red: `#${new THREE.Color(base.red)
        .lerp(new THREE.Color(value >= 0 ? LIGHT_COLORS.soul.bright : LIGHT_COLORS.soul.dark), k)
        .getHexString()}`,
      iris: value < -14 ? LIGHT_COLORS.soul.darkIris : base.iris,
    })).size;
  }
  function become(id) {
    if (id === get().form && !state.preview) return;
    keep({ form: id });
    dress();
    skills.changed();
    announce(T.forms[id][0].split(',')[0]);
  }
  const who = () => ({ level: quest.level(), rifts: get().rifts.length, extra: get().extra, ...get().skills }),
    points = () => menu.toast(T.newPoint, T.newPointText, LIGHT_COLORS.toast.point, 'glutauge');
  function take(item) {
    if (get().bag.length >= BAG_MAX) {
      quest.gain(worth(item));
      ui.tip('full', 2.5);
      return true;
    }
    keep({ bag: [...get().bag, item] });
    menu.toast(`${T.found}: ${T.rare[item.rare]}`, menu.itemName(item), RARE[item.rare], item.slot);
    return true;
  }
  /** New legends join once their rift is closed or the story has got that far. */
  function legends() {
    const s = get(),
      open = Object.entries(FORMS)
        .filter(
          ([k, { from }]) =>
            !s.forms.includes(k) && (from.rift ? s.rifts.includes(from.rift) : s.story > stepIndex(from.step)),
        )
        .map(([k]) => k);
    if (!open.length) return;
    keep({ forms: [...s.forms, ...open] });
    for (const k of open) menu.toast(T.newForm, T.forms[k][0], NODES[FORMS[k].bar[0]].tone, k);
  }
  function fate(good, amount, from) {
    keepPerson({
      soul: deed(state.save.soul, { amount: good ? amount : -amount }),
      given: state.save.given + (good ? 1 : 0),
      taken: Math.max(0, state.save.taken + (good ? 0 : 1)),
    });
    if (good) {
      fight.heal(20);
      spirits.send(
        from,
        w
          .copy(from)
          .add(v.set((Math.random() - 0.5) * 30, 26, (Math.random() - 0.5) * 30))
          .clone(),
      );
      sound.play('giveBack');
    } else {
      sound.play('devour');
      fight.heal(40);
      for (let i = 0; i < 3; i++)
        fx.ring(v.copy(S.pos).setY(S.pos.y + 0.4 + i * 0.6), 2.4 + i, LIGHT_COLORS.healRing, { life: 0.7 });
      fx.burst(v.copy(S.pos).setY(S.pos.y + 1), {
        n: 30,
        color: LIGHT_COLORS.healSpark,
        speed: 5,
        up: 5,
        g: -2,
        life: 1.2,
      });
      fight.shake(0.4);
    }
    dress();
  }
  const cheer = (at, voice, power = 1) => {
    v.set(at.x, at.y + 1.8, at.z);
    fx.ring(v, 9 * power, GOLD, { life: 0.9 });
    fx.burst(v, { n: 60, color: LIGHT_COLORS.cheerSpark, glow: 3, speed: 7 * power, up: 9, g: 4, life: 1.8 });
    fight.shake(0.5);
    state.flash = calm ? 0.08 : 0.3;
    sound.play(voice);
    fight.heal(100);
  };
  // ---- Adventure, finds, story and ending
  const quest = createAdventure({
      foes,
      keeper,
      arena,
      solids,
      world: { shrines, rifts, cranes },
      S,
      get,
      keep,
      g: {
        story: () => story,
        calm() {
          state.gloomTo = 0;
        },
        busy: () => !free() || S.down > 0 || story.A.busy,
        banner,
        wave(n, all) {
          banner(`${T.wave} ${n} ${T.of} ${all}`);
        },
        legend(r) {
          const [id, moves, tone] = LEGEND[r.id] ?? [];
          if (!id) return null;
          cast.guest(id);
          const f = foes.spawn([r.x, r.y, r.z], {
            who: 'gast',
            body: 95 + get().rifts.length * 24 + quest.level() * TOUGH_BOSS,
            boss: true,
          });
          if (f) Object.assign(f, { moves, tone, title: `${T.shadowOf} ${T.forms[id][0].split(',')[0]}` });
          return f;
        },
        levelUp(n) {
          ui.tip('level', 3.5);
          points();
          announce(`${T.level} ${n}`);
          sound.play('level');
          fight.heal(100);
          fx.ring(v.copy(S.pos).setY(S.pos.y + 0.3), 6, GOLD, { life: 0.9 });
        },
        sealed() {
          if (ui.tipKey !== 'sealed') ui.tip('sealed', 4);
        },
        async riftOpens(r) {
          state.gloomTo = 1;
          announce(T.places[r.last ? 'grund' : r.id]);
          sound.play('riftOpen');
          fight.shake(0.4);
          await story.before(r);
        },
        bossRises(f) {
          announce(f.title ?? T.boss);
          fight.shake(0.8);
          state.ink = calm ? 0 : 0.12;
        },
        riftClosed(r) {
          state.gloomTo = 0;
          cheer(r, 'riftClose', 2);
          ui.tip('closed', 4);
        },
        shrine(s) {
          cheer(s, 'shrine');
          announce(T.places[s.id]);
          wait(1.2).then(async () => {
            if (!state.save.tech) await forge();
            ui.tip('shrine', 6);
          });
        },
        crane(at) {
          fx.ring(at, 3, GOLD, { life: 0.5, flat: false });
          fx.burst(at, { n: 18, color: LIGHT_COLORS.cheerSpark, glow: 3, speed: 4, up: 5, g: 4, life: 0.9 });
          F.energy = Math.min(1, F.energy + 0.35);
          sound.play('ring', { n: cranes.taken.size });
          ui.tip('crane', 2);
        },
      },
    }),
    finds = createFinds(scene, {
      solids,
      S,
      fx,
      sound,
      get,
      keep,
      take,
      gain: (n) => quest.gain(n),
      level: () => quest.level(),
      luck: () => skills.sum.glueck,
      busy: () => !free() || S.down > 0,
    });
  async function ending(which) {
    const good = !['dorfBoese', 'naht'].includes(which),
      p = S.pos;
    state.film = {
      t: 0,
      dur: 40,
      from: [p.x + 20, p.y + 12, p.z + 34],
      to: [p.x + 60, p.y + 90, p.z + 150],
      look: [PLACE.baum.x, 70, PLACE.baum.z],
      fov: 54,
    };
    ui.end({
      good,
      given: state.save.given,
      taken: state.save.taken,
      side: sideOf(state.save.soul.value),
      time: get().time,
    });
    $('#end h2').textContent = T.endings[which][0];
    $('#end-text').textContent = T.endings[which][1];
    release();
  }

  const card = (n) => {
      const e = $('#act');
      sound.play('chapter');
      e.querySelector('small').textContent = `${T.act} ${n + 1}`;
      e.querySelector('b').textContent = T.acts.start[n] ?? T.acts[get().path ?? 'dorf'][n - T.acts.start.length];
      e.classList.remove('on');
      void e.offsetWidth;
      e.classList.add('on');
      e.onanimationend = () => e.classList.remove('on');
    },
    curtain = async (change) => {
      S.frozen = true;
      state.fadeTo = 1;
      await wait(0.6);
      change();
      state.fadeTo = 0;
      await wait(0.3);
      S.frozen = false;
    };
  const story = createStory({
    S,
    state,
    foes,
    keeper,
    arena,
    solids,
    cast,
    props,
    shadows,
    fight,
    fx,
    sound,
    spirits,
    companions,
    free,
    say,
    wait,
    until,
    put: (o) => put(o),
    get,
    keep,
    quest: () => quest,
    g: {
      announce,
      banner,
      tip: (k, t) => ui.tip(k, t),
      act: card,
      curtain,
      ending,
      ask,
      points,
      ownShadow(on) {
        hero.vrm.scene.traverse((o) => {
          if (!o.isMesh || o.userData.twin) return;
          o.userData.cast ??= o.castShadow;
          o.castShadow = on && o.userData.cast;
        });
      },
      shrine: (id) => shrines.find((s) => s.id === id),
      cliff: () => [PLACE.klippe.x + 2, PLACE.klippe.y + 0.5, PLACE.klippe.z + 5],
    },
  });

  // ---- Role menu, questions, controller
  /** Question with multiple answers; the test run answers on its own. */
  async function ask(question, options) {
    if (testing && !params.has('talk'))
      return options.find(([k]) => window.bot?.wahl?.includes(k))?.[0] ?? options[0][0];
    state.asking = true;
    sound.play('question');
    S.frozen = true;
    release();
    state.shot = talkShot();
    const r = await menu.ask(address(question, get().figure.call), options);
    state.asking = false;
    state.shot = null;
    S.turnTo = undefined;
    S.frozen = false;
    cam.fresh = true;
    input.clear();
    grab();
    return r;
  }
  const menu = createMenu({
    get,
    keep,
    who,
    name: () => state.save.look.name,
    on: {
      skills(id) {
        if (id) sound.play('learn');
        skills.refresh();
      },
      form() {
        dress();
        skills.changed();
      },
      gear() {
        sound.play('equip');
        skills.refresh();
      },
      scrap(i) {
        quest.gain(worth(i));
      },
      figure: dress,
      skill: (i) => act(`skill${i}`),
      name(n) {
        keepPerson({ look: { ...state.save.look, name: n } });
      },
      tab() {},
    },
  });
  function openRole(tab, creating = false, back = null) {
    if (!creating && foes.fighting) {
      ui.tip('fightMenu', 2);
      return;
    }
    state.preview = true;
    state.roleBack = back;
    state.formWas = get().form;
    if (creating) keep({ form: SELF });
    dress();
    menu.show(tab, creating);
    ui.mode('rolle');
    release();
  }
  function closeRole() {
    state.preview = false;
    S.turnTo = undefined;
    const back = state.roleBack;
    state.roleBack = null;
    if (menu.M.creating) {
      keep({ made: true });
      if (!testing) count('play');
      menu.M.creating = false;
      begin();
      return;
    }
    if (back) ui.mode(back);
    else resume();
  }
  $('#rolle-zu').onclick = closeRole;
  $('#p-role').onclick = () => act('koennen');
  const pad = createPad({
    act,
    playing,
    talking: () => ui.talking,
    advance: () => ui.advance(),
    tab: (d) => {
      if (mode() === 'rolle') menu.step(d);
    },
    back() {
      if (mode() === 'rolle') {
        if (!menu.M.creating) closeRole();
      } else if (['pause', 'map'].includes(mode())) resume();
    },
    onKind: showKeys,
  });
  const plainTip = ui.tip;
  ui.tip = (k, t) => {
    const own = k + (pad.on ? 'Pad' : touch ? 'Touch' : '');
    plainTip(T.tips[own] ? own : k, t);
  };
  /** Button glyphs matching the controller, otherwise the keyboard. */
  function showKeys(kind) {
    const g = GLYPHS[kind],
      text = (id, t) => {
        $(id).textContent = t;
      };
    document.body.dataset.pad = kind ?? 'aus';
    text('#b-give kbd', g?.lb ?? 'E');
    text('#b-take kbd', g?.rb ?? 'F');
    text('#tech kbd', g?.rb ?? 'R');
    state.glyphs = g ? ['a', 'x', 'y', 'b'].map((k) => `${g.lt} ${g[k]}`) : null;
    $('#next').dataset.pad = g?.a ?? '';
    if (!touch)
      $('#help').replaceChildren(
        ...(g ? T.padHelp.map((t) => t.replace(/\{(\w+)\}/g, (_, k) => g[k])) : [...T.help, ...T.keyHelp]).map(
          helpLine,
        ),
      );
    if (kind)
      menu.toast(
        T.padOn,
        { xbox: 'Xbox', ps: 'PlayStation', luna: 'Amazon Luna' }[kind],
        LIGHT_COLORS.toast.pad,
        'selbst',
      );
  }
  function wheelTick() {
    if (!menu.wheel.on) return;
    if (pad.wheel) state.padWheel = true;
    if (state.padWheel && !pad.wheel) {
      /* released: the selection stays */
    } else if (pad.wheel) {
      const [x, y] = pad.look.some(Boolean) ? pad.look : (pad.move ?? [0, 0]);
      menu.wheelMove(x, y);
    } else menu.wheelMove(state.wheelDx * 14, state.wheelDy * 14);
    if (pad.wheel || input.on('KeyT')) return;
    const id = menu.wheelClose();
    state.slow = state.padWheel = null;
    if (free() && id) become(id);
  }

  // ---- Map, travel, place names
  const map = createMap(land, {
    travel,
    mark(x, z) {
      quest.A.mark = { x, z, y: solids.top(x, z) };
      openMap();
    },
  });
  function openMap() {
    ui.mode('map');
    release();
    const g = quest.goal().at;
    map.show({
      shrines,
      rifts,
      hero: { x: S.pos.x, z: S.pos.z, yaw: S.yaw },
      goal: g,
      stats: `${T.level} ${quest.level()}   ${T.rifts} ${get().rifts.length}/5   ${T.shrines} ${get().shrines.length}/${shrines.length}   ${T.cranes} ${cranes.taken.size}/${cranes.spots.length}`,
    });
  }
  const beside = (s) => {
    const a = Math.atan2(-s.x, -s.z),
      x = s.x + Math.sin(a) * 4.4,
      z = s.z + Math.cos(a) * 4.4;
    return { at: [x, solids.top(x, z, s.y + 3), z], yaw: a + 1 };
  }; // angled away from the shrine, otherwise the camera ends up inside it
  async function travel(s) {
    if (ui.talking || state.asking || state.film || S.frozen) {
      resume();
      ui.tip('scene', 3);
      return;
    }
    if (foes.fighting) {
      resume();
      ui.tip('busy', 3);
      return;
    }
    resume();
    S.frozen = true;
    state.fadeTo = 1;
    await wait(0.55);
    quest.reset();
    story.reset();
    foes.clear();
    skills.stop();
    put(beside(s));
    keep({ last: s.id });
    announce(T.places[s.id]);
    state.fadeTo = 0;
    S.frozen = false;
  }
  function put({ at, yaw }) {
    S.glide = false;
    runner.place(at, yaw);
    cam.yaw = yaw;
    cam.pitch = 0.12;
    cam.fresh = true;
    state.flow = 0;
    companions.snap(S.pos, S.yaw);
  }
  function whereAmI() {
    const spot =
      Object.entries(PLACE).find(([, p]) => Math.hypot(p.x - S.pos.x, p.z - S.pos.z) < p.r + 26)?.[0] ?? null;
    if (spot && spot !== state.spot) {
      announce(T.places[spot]);
      sound.play('place');
    }
    if (spot) state.spot = spot;
    else if (
      state.spot &&
      Math.hypot(PLACE[state.spot].x - S.pos.x, PLACE[state.spot].z - S.pos.z) > PLACE[state.spot].r + 90
    )
      state.spot = null;
  }

  // ---- Start and menus
  const AT_SHRINE = () =>
    get().shrines.length
      ? beside(shrines.find((s) => s.id === get().last))
      : { at: [PLACE.klippe.x + 2, PLACE.klippe.y + 0.5, PLACE.klippe.z + 9], yaw: Math.PI };
  /** Back to where the player stopped, on top of whatever stands there today. */
  const START = () => {
    const { here } = get();
    if (!here) return AT_SHRINE();
    return { at: [here.x, solids.top(here.x, here.z, here.y + 0.3), here.z], yaw: here.yaw };
  };
  /** Remembers the place, but only a safe one: feet on dry ground, no fight, no scene. */
  function remember() {
    const { x, y, z } = S.pos,
      safe =
        free() &&
        !S.frozen &&
        !foes.fighting &&
        S.down <= 0 &&
        S.state === 'ground' &&
        solids.top(x, z, y + 0.3) > WATER;
    if (safe) state.isle = { ...state.isle, here: { x, y, z, yaw: S.yaw } };
    state.stored = stand.write(store, state.isle);
  }
  function begin() {
    ui.mode('play');
    state.film = null;
    state.running = true;
    S.frozen = false;
    put(START());
    for (const c of ['russ', 'kiesel'])
      companions.show(
        c,
        v
          .copy(S.pos)
          .setY(S.pos.y + 2)
          .clone(),
      );
    companions.snap(S.pos, S.yaw);
    grab();
    if (!state.told) {
      state.told = true;
      story.run().catch((e) => {
        console.error(e);
      });
    }
  }
  let sure = null,
    label = '';
  const unsure = () => {
      if (sure) sure.textContent = label;
      sure = null;
    },
    restart = (b) => {
      if (sure !== b) {
        unsure();
        sure = b;
        label = b.textContent;
        b.textContent = T.restartSure;
        return;
      }
      state.isle = stand.fresh();
      stand.write(store, state.isle);
      location.reload();
    };
  /** Back to the fork in the road: figure, skills and loot stay, the plot restarts from there. */
  const otherWay = () => {
    state.isle = {
      ...state.isle,
      path: null,
      ende: null,
      fate: {},
      story: FORK - 1,
      here: null,
      rifts: state.isle.rifts.filter((r) => FIRST_RIFTS.includes(r)),
    };
    stand.write(store, state.isle);
    location.reload();
  };
  ui.bind({
    start: () => (get().made ? begin() : openRole('figur', true)),
    fresh: restart,
    'open-look': () => openRole('figur', !get().made, 'title'),
    'pause-look': () => openRole('koennen', false, 'pause'),
    other: otherWay,
    'pause-other': otherWay,
    'pause-tech': () =>
      ui.forge(state.save.tech, (tech) => {
        keepPerson({ tech });
        ui.mode('pause');
      }),
    'pause-map': openMap,
    go: resume,
    'pause-fresh': restart,
    'map-close': resume,
    roam: () => {
      state.film = null;
      resume();
      cam.fresh = true;
    },
    again: restart,
    sound: () => sound.toggle(),
  });
  sound.onChange((on) => $('#sound').setAttribute('aria-pressed', on));
  hearInterface(sound, { key: 'KeyN' });
  createMixer($('#mixer'), sound, T.volume);
  for (const a of ['hit', 'jump', 'dash', 'turn', 'tech', 'map']) {
    const b = $(`#p-${a}`);
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (a === 'jump') pressed.jump = true;
      act(a);
    });
    for (const n of ['pointerup', 'pointerleave', 'pointercancel'])
      b.addEventListener(n, () => {
        if (a === 'jump') pressed.jump = false;
      });
  }
  for (const k of ['give', 'take']) {
    const b = $(`#b-${k}`);
    b.addEventListener('pointerdown', () => {
      pressed[k] = true;
    });
    for (const n of ['pointerup', 'pointerleave', 'pointercancel'])
      b.addEventListener(n, () => {
        pressed[k] = false;
      });
  }

  // ---- Per-frame logic: prompts, movement, allies, HUD
  function prompts(dt) {
    const near = (q, r) => Math.hypot(q.x - S.pos.x, q.z - S.pos.z) < r && Math.abs(q.y - S.pos.y) < 4,
      k = foes.kneeling
        .filter((f) => !f.mute && near(f.pos, f.boss ? 5 : 3.8))
        .sort((a, b) => a.pos.distanceTo(S.pos) - b.pos.distanceTo(S.pos))[0];
    let p = null;
    if (k)
      p =
        state.prompt?.foe === k
          ? state.prompt
          : { foe: k, give: k.labels?.give ?? T.give, take: k.labels?.take ?? T.take, hold: 0 };
    else if (state.save.taken > 0 && !foes.fighting) {
      const s = shrines.find((q) => q.lit && near(q, 4));
      if (s) p = state.prompt?.shrine === s ? state.prompt : { shrine: s, give: T.undo, hold: 0 };
    }
    state.prompt = p;
    if (!p || !free() || S.down > 0) {
      ui.choice(null);
      if (!state.shot) {
        S.kneel = false;
        if (S.turnTo !== undefined && !state.preview) S.turnTo = undefined;
      }
      return;
    }
    const key =
        state.press ??
        (pressed.give || pad.held.give || input.on('KeyE')
          ? 'give'
          : pressed.take || pad.held.take || input.on('KeyF')
            ? 'take'
            : null),
      which = key && p[key] ? key : null;
    if (which !== p.which) p.hold = 0;
    p.which = which;
    p.hold = which ? p.hold + dt / HOLD : 0;
    S.kneel = !!which && S.state === 'ground';
    const at = p.foe?.pos ?? p.shrine;
    S.turnTo = which ? Math.atan2(at.x - S.pos.x, at.z - S.pos.z) : undefined;
    ui.choice(p);
    if (p.hold < 1) return;
    state.prompt = null;
    S.kneel = false;
    S.turnTo = undefined;
    ui.choice(null);
    if (p.foe) {
      fate(
        which === 'give',
        p.foe.boss ? 12 : 5,
        v
          .copy(p.foe.pos)
          .setY(p.foe.pos.y + 1)
          .clone(),
      );
      if (p.foe.keep) {
        p.foe.mute = true;
        p.foe.onChoice?.(which);
      } else foes.leave(p.foe);
    } else {
      keepPerson({ taken: state.save.taken - 1 });
      fate(true, 8, v.set(p.shrine.x, p.shrine.y + 2.5, p.shrine.z).clone());
      story.undo();
    }
  }
  /** Speed, gliding, updraft. */
  function motion(dt) {
    const i = state.lastMove,
      straight = Math.hypot(i.x, i.y) > 0.9 && i.y > 0.3 && S.state === 'ground' && !foes.fighting && !S.act;
    state.runTime = straight ? (state.runTime ?? 0) + dt : S.state === 'ground' ? 0 : (state.runTime ?? 0);
    state.flow = damp(
      state.flow,
      state.runTime > FLOW_AFTER ? 1 : S.state === 'ground' ? 0 : state.flow,
      (1 / FLOW_TIME) * 2,
      dt,
    );
    const held = pressed.jump || pad.held.jump || input.on('Space') || state.hold,
      high = S.pos.y - Math.max(WATER, solids.top(S.pos.x, S.pos.z, S.pos.y));
    const flew = S.glide;
    if (S.state !== 'air' || S.hurt > 0 || S.down > 0) S.glide = false;
    else if (!held || !free()) S.glide = false;
    else if (!S.glide && S.vel.y < 1.5 && high > 2.2 && S.dash <= 0 && !S.act) {
      S.glide = true;
      sound.play('glideOpen');
    }
    if (flew && !S.glide) sound.play('glideClose');
    const rose = state.rose;
    state.rose = false;
    S.rise = 0;
    const lift = winds.find(
      (q) => Math.hypot(q.x - S.pos.x, q.z - S.pos.z) < q.r && S.pos.y < q.top && S.pos.y > q.y - 3,
    );
    if (lift) {
      if (S.glide) {
        S.rise = 17 * clamp((lift.top - S.pos.y) / 7, 0.15, 1);
        state.rose = true;
        if (!rose) sound.play('updraft');
      } else if (free() && S.state !== 'climb' && ui.tipKey !== 'wind') ui.tip('wind', 2.5);
    }
    const spin = angle(S.yaw - (state.lastYaw ?? S.yaw)) / Math.max(dt, 0.001);
    state.lastYaw = S.yaw;
    S.tilt = damp(
      S.tilt ?? 0,
      S.glide ? 0.95 - (S.rise ? 0.5 : 0) : S.state === 'ground' ? state.flow * 0.16 : 0,
      S.glide ? 7 : 12,
      dt,
    );
    S.bank = damp(
      S.bank ?? 0,
      S.glide ? clamp(-spin * 0.35, -0.6, 0.6) : clamp(-spin * 0.05, -0.16, 0.16) * state.flow,
      6,
      dt,
    );
  }
  function helpers(dt) {
    // Echoes you gave back send cranes, devoured ones strike as shadows
    if (!foes.fighting || S.frozen) return;
    state.ally -= dt;
    if (state.ally > 0) return;
    const { given, taken } = state.save,
      n = given + taken,
      t = foes.nearest(S.pos, 24);
    state.ally = n ? 8 / Math.min(4, 1 + n / 5) : 2;
    if (!t || !n) return;
    const light = Math.random() * n < given;
    if (light)
      shots.crane(
        v
          .copy(S.pos)
          .setY(S.pos.y + 3)
          .clone(),
        new THREE.Vector3(0, 14, 0),
        {
          target: t,
          dmg: 6,
          both: true,
          side: state.side,
          tones: LIGHT_COLORS.strikeTones,
          turn: 4,
          life: 4,
          size: 0.9,
        },
      );
    else {
      v.copy(t.pos).setY(t.pos.y + 1.2);
      fx.arc(v, Math.random() * 6, 0.5, 2.2, LIGHT_COLORS.finisher.arc);
      fx.burst(v, { n: 22, color: LIGHT_COLORS.finisher.spark, speed: 6, up: 5 });
      fight.struck(
        t,
        { side: other(state.side), dmg: 8, both: true, push: 4 },
        { x: t.pos.x - S.pos.x, z: t.pos.z - S.pos.z },
      );
    }
  }
  const project = (x, y, z) => {
    v.set(x, y, z).project(camera);
    return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight, nx: v.x, ny: v.y, back: v.z > 1 };
  };
  function hud(dt) {
    document.body.dataset.film = !!state.film;
    const goal = quest.goal();
    ui.side(state.side);
    {
      const b = skills.bar();
      menu.setBar(b, state.glyphs);
      menu.barTick(skills.cool, F.energy, b);
    }
    ui.goal(state.running ? goal.key : null);
    ui.tick(dt, {
      life: F.life,
      energy: F.energy,
      tech: state.save.tech,
      way: sideOf(state.save.soul.value),
      grab:
        !touch &&
        !testing &&
        !pad.on &&
        free() &&
        !input.s.loose &&
        document.pointerLockElement !== canvas &&
        state.running,
    });
    const list = [];
    if (free())
      for (const f of foes.pool)
        if (foes.open(f)) {
          const q = project(f.pos.x, f.pos.y + 2.75, f.pos.z);
          if (f.boss || (!q.back && f.pos.distanceTo(S.pos) < 34))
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
    if (goal.at && free()) {
      const t = goal.at,
        q = project(t.x, t.y + 3, t.z),
        d = Math.round(Math.hypot(t.x - S.pos.x, t.z - S.pos.z));
      let { nx, ny } = q;
      if (q.back) {
        nx = -nx;
        ny = -0.8;
      }
      const k = Math.max(Math.abs(nx) / 0.86, Math.abs(ny) / 0.72, q.back ? 1.0001 : 0),
        edge = k > 1;
      if (edge) {
        nx /= k;
        ny /= k;
      }
      if (d > 5)
        m = { x: ((nx + 1) / 2) * innerWidth, y: ((1 - ny) / 2) * innerHeight, d, edge, a: Math.atan2(nx, ny) };
    }
    ui.marker(m);
    {
      const b = story.A.bark,
        e = $('#bark'),
        q = b && project(b.p.pos.x, b.p.pos.y + 1.95 * b.p.size, b.p.pos.z);
      e.hidden = !b || q.back;
      if (b) {
        e.textContent = address(b.text, get().figure.call);
        e.style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px) translate(-50%,-100%)`;
      }
    }
    if (playing())
      map.update(dt, {
        pos: S.pos,
        yaw: S.yaw,
        look: cam.yaw,
        shrines,
        rifts,
        cranes: cranes.spots.filter((c, i) => !cranes.taken.has(i) && Math.hypot(c[0] - S.pos.x, c[2] - S.pos.z) < 90),
        goal: goal.at,
        foes: foes.pool.filter(foes.open),
        night: state.moon,
      });
  }
  function rescue(dt) {
    if (S.down <= 0) return;
    S.down = Math.max(S.down, 2);
    state.fallen += dt;
    if (state.fallen > 1.5) state.fadeTo = 1;
    if (state.fallen > 2.3) {
      quest.reset();
      story.reset();
      foes.clear();
      shots.clearOrbs();
      skills.stop();
      put(AT_SHRINE());
      fight.revive();
      state.fadeTo = 0;
      state.fallen = 0;
      state.gloomTo = 0;
      ui.tip('fall', 3);
    }
  }
  /** Light and movement for the glass of the interface: the sun's place on screen, and how hard she turns. */
  function shine(dt) {
    const e = camera.matrixWorld.elements,
      side = S.vel.x * e[0] + S.vel.z * e[2],
      push = clamp((side - (state.wasSide ?? side)) / Math.max(dt, 0.004), -40, 40),
      { sunAt } = picture;
    glass?.update(dt, {
      moon: state.moon,
      sunAt: { x: clamp(sunAt.x - 0.5, -1, 1), y: sunAt.y - 0.5 },
      push,
      jolt: state.wasFall < -9 && S.state === 'ground' ? 0.7 : 0,
    });
    state.wasSide = side;
    state.wasFall = S.vel.y;
  }
  /** Tells the music and the ambience what is going on. */
  function listen(dt) {
    const near = rifts.reduce(
      (d, r) => (r.open && !r.sealed ? Math.min(d, Math.hypot(r.x - S.pos.x, r.z - S.pos.z)) : d),
      1e9,
    );
    sound.scene(dt, {
      music: mood(dt, {
        title: !state.running,
        ended: mode() === 'end',
        boss: foes.pool.some((f) => f.boss && (foes.open(f) || f.mode === 'rise')),
        fighting: foes.fighting,
        race: !!story.A.race,
        gloomy: state.gloom > 0.4,
        village: state.spot === 'hafen',
      }),
      side: state.side,
      speed: S.speed,
      glide: S.glide,
      camera,
      height: Math.max(0, S.pos.y - solids.ground(S.pos.x, S.pos.z)),
      night: state.moon,
      coast: clamp(1 - S.pos.y / 9),
      rift: clamp(1 - near / 60) ** 2,
      calm: !foes.fighting,
    });
  }
  // ---- Main step and rendering
  let slowTick = 0;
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
    if (['pause', 'forge', 'map', 'rolle'].includes(mode()) || state.asking) dt = 0;
    pad.prompt = !!state.prompt;
    pad.poll(real);
    U.uTime.value += dt;
    state.sinceTurn += real;
    let i = pad.mix(input.read(real), real);
    if (menu.wheel.on) {
      state.wheelDx = i.dx;
      state.wheelDy = i.dy;
      i = { ...i, dx: 0, dy: 0 };
      if (pad.wheel) i = { ...i, x: 0, y: 0 };
    }
    wheelTick();
    state.lastMove = free() ? i : { x: 0, y: 0 };
    if (free()) {
      cam.yaw -= i.dx;
      cam.pitch = clamp(cam.pitch + i.dy, -0.6, 1.25);
      if (state.running) state.isle.time += real;
    }
    if (dt === 0 && state.preview) {
      S.yaw += angle(0.5 - S.yaw) * (1 - Math.exp(-7 * real));
      const was = S.pos.clone();
      runner.step(real, { x: 0, y: 0 }, cam.yaw, false);
      S.pos.copy(was);
      for (const s of shadows) s.update(S);
    }
    if (dt > 0) {
      if (state.running) prompts(dt);
      skills.update(dt);
      if (S.turnTo !== undefined) S.yaw += angle(S.turnTo - S.yaw) * (1 - Math.exp(-7 * dt));
      fight.update(dt, free() && (input.s.fire || pad.held.fire || input.on('KeyJ')));
      motion(dt);
      runner.step(dt, state.lastMove, cam.yaw, foes.fighting);
      foes.update(dt, S);
      const boss = foes.pool.find((f) => f.boss && f.mode !== 'off');
      keeper.update(dt, boss, S);
      shots.update(dt, foes, S.pos);
      if (state.running) {
        quest.update(dt);
        story.update(dt);
        helpers(dt);
        finds.update(dt);
      }
      cast.update(dt);
      for (const s of shadows) s.update(S);
      dust.update(dt);
      glider.update(dt, S);
      for (const s of shrines) s.update(dt);
      for (const r of rifts) r.update(dt, S.pos);
      cranes.update(dt);
    }
    companions.update(
      real,
      S,
      state.shot ? cam.pos : (foes.nearest(S.pos, 14)?.pos ?? null),
      foes.fighting && !state.shot,
      !!state.shot,
    );
    for (const c of Object.values(companions.list)) c.g.visible = c.here && c.pos.distanceTo(camera.position) > 2.1;
    spirits.update(real, state.moon);
    rescue(dt);
    const want = state.side === MOON ? 1 : 0;
    state.moon += clamp(want - state.moon, -real / 0.42, real / 0.42);
    U.uMoon.value = state.moon;
    view.update(real);
    lights.update(state.moon, state.film ? cam.look : S.pos, camera);
    ground.update(camera);
    forest.update(camera.position);
    for (const q of grass) q.at.copy(state.film ? camera.position : S.pos);
    fx.update(dt, camera);
    hud(real);
    slowTick -= real;
    if (slowTick < 0) {
      slowTick = 0.4;
      if (state.running && free()) {
        whereAmI();
        legends();
      }
      if (state.running) remember();
    }
    const l = picture.look;
    if (state.wave >= 0) {
      state.wave += real * (40 + state.wave * 3.4);
      if (state.wave > 2200) state.wave = -1;
    }
    l.uWave.value = state.wave;
    state.shake = damp(state.shake, 0, 7, real);
    state.flash = damp(state.flash, 0, 9, real);
    state.ink = Math.max(0, state.ink - real);
    state.gloom = damp(state.gloom, state.gloomTo ?? 0, 1.5, real);
    l.uGloom.value = state.gloom * 0.55;
    if (pad.on && (F.hurtFlash > 0.96 || state.shake > (state.shook ?? 0) + 0.2))
      pad.rumble(clamp(F.hurtFlash > 0.96 ? 0.9 : state.shake), 0.4, F.hurtFlash > 0.96 ? 220 : 130);
    state.shook = state.shake;
    l.uFlash.value = state.flash;
    l.uInk.value = state.ink > 0 ? 1 : 0;
    l.uHurt.value = Math.max(F.hurtFlash * 0.55, F.life < 30 && playing() ? 0.28 : 0);
    l.uRush.value = calm
      ? 0
      : damp(l.uRush.value, S.dash > 0 ? 0.7 : S.glide ? 0.16 : state.flow * 0.3 * clamp((S.speed - 12) / 6), 7, real);
    state.fade = damp(state.fade, state.fadeTo, 6, real);
    l.uFade.value = state.fade;
    listen(real);
    shine(real);
    for (const q of [...waiters])
      if (q.test()) {
        waiters.splice(waiters.indexOf(q), 1);
        q.done();
      }
  }
  /** Draw everything once, hidden objects included, so nothing stutters on its first appearance later. */
  function warm() {
    renderer.shadowMap.needsUpdate = true;
    const kept = [];
    scene.traverse((o) => {
      kept.push([o, o.visible, o.frustumCulled]);
      o.visible = true;
      o.frustumCulled = false;
    });
    picture.render();
    for (const [o, visible, culled] of kept) {
      o.visible = visible;
      o.frustumCulled = culled;
    }
    picture.render();
  }
  let odd = false;
  const draw = () => {
    odd = !odd;
    if (odd || cam.fresh) renderer.shadowMap.needsUpdate = true;
    picture.render();
  };
  let ratio = Math.min(devicePixelRatio, touch ? 1.25 : 1.6),
    manual = false,
    last = 0,
    n = 0,
    sum = 0,
    before = null,
    settled = false;
  const resize = () => {
    renderer.setPixelRatio(ratio);
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    picture.resize(innerWidth, innerHeight, ratio);
    dust.uScale.value = (innerHeight * ratio) / (2 * Math.tan((58 * Math.PI) / 360));
  };
  addEventListener('resize', resize);
  resize();
  skills.refresh();
  showKeys(null);
  dress();
  put(START());
  ui.title(get().met);
  if (!testing) count('visit').then((totals) => showCount($('#count'), totals, T.count, lang));
  step(STEP);
  warm();
  ui.load(1);
  await breathe();
  ui.mode('title');
  renderer.setAnimationLoop((ts) => {
    const real = Math.min(0.5, (ts - last) / 1000);
    last = ts;
    if (manual || document.hidden) return;
    step(clamp(real, 0.001, 0.05));
    draw();
    if (real > 0.12 || settled) return;
    sum += real;
    if (++n < 90) return;
    const mean = sum / n;
    n = sum = 0;
    if (before && mean > before.mean * 0.93) {
      ratio = before.ratio;
      settled = true;
      resize();
    } else if (mean > 1 / 57 && ratio > 0.75) {
      before = { mean, ratio };
      ratio = Math.max(0.75, ratio * 0.82);
      resize();
    } else before = null;
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      sound.suspend();
      input.clear();
      if (playing() && !state.asking && !testing) pause();
    } else sound.resume();
  });
  // ---- Test hooks
  if (testing) {
    window.G = {
      sound,
      glass,
      companions,
      THREE,
      S,
      F,
      U,
      state,
      cam,
      camera,
      scene,
      renderer,
      picture,
      shadows,
      runner,
      skills,
      finds,
      menu,
      pad,
      become,
      openRole,
      closeRole,
      dress,
      ask,
      foes,
      fight,
      solids,
      land,
      shrines,
      rifts,
      winds,
      cranes,
      quest,
      story,
      cast,
      input,
      ui,
      forest,
      begin,
      act,
      step,
      put,
      keep,
      get,
      travel,
      SILVER,
      draw,
      manual: (m) => {
        manual = m;
      },
      ratio: (r) => {
        ratio = r;
        settled = true;
        resize();
      },
    };
    await import('../dev/island.js');
  }
}
main().catch((e) => {
  console.error(e);
  ui.fail();
});
