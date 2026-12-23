import * as THREE from 'three';
import { U } from './toon.js';
import { clamp, lerp, damp, angle, smooth } from './noise.js';
import { landMap, createLand, terrain, WATER, HALF } from './land.js';
import { createSolids, createTown } from './town.js';
import { createTrees, createGrass, createSky } from './nature.js';
import { person, crowd, ribbons } from './figure.js';
import { createDust, createPost } from './fx.js';
import { createThief } from './thief.js';
import { createInput } from './input.js';
import { createSound } from './audio/index.js';
import { createGlass } from './glass/index.js';
import { createMood } from './audio/mood.js';
import { hearInterface } from './audio/interface.js';
import { createHud } from './hud.js';
import { T } from './texts.js';
import { RUNNER } from './palette/runner.js';

const RUN = 14.5,
  WALK = 4.2,
  GRAVITY = 25,
  JUMP = 10.6,
  STEP_UP = 0.85,
  CLIMB = 9.5,
  BELLS = 3,
  KEY = 'dachlaeufer.best',
  START = [0, 9];
const params = new URLSearchParams(location.search),
  pause = () => new Promise((r) => setTimeout(r, 16));
async function main() {
  const coarse = matchMedia('(pointer:coarse)').matches,
    calm = matchMedia('(prefers-reduced-motion:reduce)').matches,
    quality = coarse ? { ratio: 1.4, shadow: 1024, grass: 9000 } : { ratio: 1.6, shadow: 2048, grass: 26000 };
  document.body.dataset.touch = coarse;
  const canvas = document.querySelector('#view'),
    renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.info.autoReset = false;
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(60, 1, 0.15, 1600);
  scene.fog = new THREE.FogExp2(RUNNER.light.fog, 0.0019);
  const sun = new THREE.DirectionalLight(RUNNER.light.sun, 3.1),
    hemi = new THREE.HemisphereLight(RUNNER.light.sky, RUNNER.light.ground, 1.7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(quality.shadow, quality.shadow);
  Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, near: 1, far: 320 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.09;
  scene.add(sun, sun.target, hemi);
  const loader = createHud([]);
  loader.load(0.1);
  await pause();
  const map = landMap(),
    land = createLand(scene, map),
    solids = createSolids();
  loader.load(0.35);
  await pause();
  const town = createTown(scene, solids);
  loader.load(0.6);
  await pause();
  const trees = createTrees(scene, solids),
    grass = createGrass(scene, map, quality.grass),
    sky = createSky(scene);
  loader.load(0.8);
  await pause();
  const hud = createHud(trees);
  hud.drawMap(solids);
  const dust = createDust(scene),
    glass = createGlass(renderer, { calm }),
    post = createPost(renderer, scene, camera, { glass }),
    sound = createSound({ remember: !new URLSearchParams(location.search).has('test') }),
    mood = createMood();
  hearInterface(sound, { key: 'KeyM' });
  crowd(
    scene,
    [
      [8, 11, 2.6],
      [10.2, 10.4, -2],
      [-13, 4, 0.4],
      [-26, 11, 1.2],
      [36, 5, 0.2],
      [52, 11, -1.4],
      [-58, 6, 0.6],
      [22, -36, 0.4],
      [24, -36.6, -1.2],
      [-28, -38, 2],
      [-52, -37, 0],
      [60, -37, 0.5],
      [92, -36, -0.8],
      [30, -77, 0.2],
      [-24, -78, 1.4],
      [-56, -77, -0.4],
      [66, -78, 0.3],
      [18, -117, 2.7],
      [-20, -115, 0.6],
      [6, 60, 3],
      [-9, 72, 1],
    ].map(([x, z, a]) => [x, solids.top(x, z, terrain(x, z) + 1), z, a]),
  );
  const hero = person(),
    tails = ribbons(scene);
  scene.add(hero.root);
  hero.root.traverse((m) => {
    if (m.isMesh) m.frustumCulled = false;
  });
  const S = {
    mode: 'title',
    pos: new THREE.Vector3(START[0], 0, START[1]),
    vel: new THREE.Vector3(),
    yaw: Math.PI,
    state: 'ground',
    jumps: 0,
    breath: 1,
    tired: false,
    gust: 0,
    gustDir: 0,
    bells: 0,
    time: 0,
    clock: 0,
    shot: 0,
    stepAt: 0,
    coyote: 0,
    buffer: 0,
    wall: 0,
    free: false,
    catchTime: 0,
    waterTold: false,
    gustTold: false,
    turn: 0,
    squash: 0,
  };
  const cam = {
      yaw: Math.PI,
      pitch: 0.2,
      dist: 6.2,
      pos: new THREE.Vector3(),
      look: new THREE.Vector3(),
      shake: 0,
      fov: 60,
      fresh: true,
    },
    v = new THREE.Vector3(),
    w = new THREE.Vector3();
  const foot = (x, y, z, water, power = 1) => {
    if (water) {
      land.ripple(x, z, 0.9 * power);
      for (let i = 0; i < 5; i++)
        dust.emit({
          x,
          y: y + 0.1,
          z,
          vx: (Math.random() - 0.5) * 3.4,
          vy: 2 + Math.random() * 2.6,
          vz: (Math.random() - 0.5) * 3.4,
          g: 11,
          life: 0.5,
          size: 0.17,
          grow: 0.5,
          color: RUNNER.effect.splash,
          a: 0.95,
        });
    } else
      for (let i = 0; i < 2; i++)
        dust.emit({
          x: x + (Math.random() - 0.5) * 0.3,
          y: y + 0.08,
          z: z + (Math.random() - 0.5) * 0.3,
          vx: (Math.random() - 0.5) * 0.9,
          vy: 0.5 + Math.random() * 0.6,
          vz: (Math.random() - 0.5) * 0.9,
          life: 0.55,
          size: 0.26 * power,
          grow: 1.5,
          color: RUNNER.effect.stepDust,
          a: 0.7,
        });
  };
  const thief = createThief(scene, solids, dust, { step: foot }),
    input = createInput(canvas, (a) => act(a));
  function act(a) {
    if (a === 'sound') return sound.toggle();
    if (S.mode !== 'play') return;
    if (a === 'grab') {
      if (!coarse) canvas.requestPointerLock?.()?.catch?.(() => {});
    } else if (a === 'jump') S.buffer = 0.13;
    else if (a === 'gust') gust();
  }
  function gust() {
    if (S.gust > 0 || S.breath < 0.24 || S.tired) return;
    S.breath -= 0.24;
    S.gust = 0.34;
    const d = v.subVectors(thief.pos, S.pos),
      close = !S.free && Math.hypot(d.x, d.z) < 16 && Math.abs(d.y) < 7;
    S.gustDir = close
      ? Math.atan2(d.x + Math.sin(thief.S.yaw) * thief.S.speed * 0.2, d.z + Math.cos(thief.S.yaw) * thief.S.speed * 0.2)
      : S.yaw;
    S.vel.y = close ? clamp(d.y * 3.2, 2.5, 16) : Math.max(S.vel.y, 2.5);
    S.yaw = S.gustDir;
    S.state = 'air';
    cam.shake = calm ? 0 : 0.35;
    sound.play('dash');
    for (let i = 0; i < 22; i++) {
      const a = Math.random() * 6.28,
        r = 1 + Math.random() * 3;
      dust.emit({
        x: S.pos.x,
        y: S.pos.y + 0.5 + Math.random(),
        z: S.pos.z,
        vx: Math.cos(a) * r - Math.sin(S.yaw) * 5,
        vy: Math.random() * 1.6,
        vz: Math.sin(a) * r - Math.cos(S.yaw) * 5,
        life: 0.5,
        size: 0.42,
        grow: 1.7,
        color: RUNNER.effect.gustPuff,
        a: 0.75,
      });
      dust.emit({
        x: S.pos.x,
        y: S.pos.y + 0.3 + Math.random() * 1.5,
        z: S.pos.z,
        vx: Math.cos(a) * r * 1.6 - Math.sin(S.yaw) * 4,
        vy: 1 + Math.random() * 2.5,
        vz: Math.sin(a) * r * 1.6 - Math.cos(S.yaw) * 4,
        g: 3,
        life: 0.9 + Math.random() * 0.5,
        size: 0.3,
        grow: 0,
        color: i % 3 ? RUNNER.effect.gustLeafDark : RUNNER.effect.gustLeafLight,
        feather: 1,
        a: 1,
      });
    }
  }
  function reset() {
    Object.assign(S, {
      yaw: Math.PI,
      state: 'ground',
      jumps: 0,
      breath: 1,
      tired: false,
      gust: 0,
      bells: 0,
      time: 0,
      free: false,
      catchTime: 0,
    });
    S.pos.set(START[0], 0, START[1]);
    S.vel.set(0, 0, 0);
    thief.reset();
    thief.S.on = true;
    U.uWind.value = 0.25;
    hud.bells(0);
    hero.root.position.copy(S.pos);
    hero.root.updateMatrixWorld(true);
    tails.reset(w.copy(S.pos).setY(1.4));
    cam.yaw = 1.2;
    cam.pitch = 0.2;
    cam.fresh = true;
  }
  function start() {
    reset();
    S.mode = 'play';
    hud.mode('play');
    hud.tip(T.tips.go, 6);
    if (!coarse && !input.s.override) canvas.requestPointerLock?.()?.catch?.(() => {});
    document.activeElement?.blur?.();
  }
  hud.bind({
    start,
    free: () => {
      S.free = true;
      S.mode = 'play';
      thief.S.on = false;
      hud.mode('play');
      hud.chase(null);
      if (!coarse) canvas.requestPointerLock?.()?.catch?.(() => {});
    },
    act,
    sound: (fn) => sound.onChange(fn),
  });
  function caught() {
    S.bells++;
    hud.bells(S.bells);
    sound.play('ring', { n: S.bells + 2 });
    cam.shake = calm ? 0 : 0.6;
    S.breath = 1;
    S.tired = false;
    S.catchTime = 0.5;
    if (S.bells >= BELLS) {
      thief.flee(200);
      thief.S.on = false;
      let best = S.time;
      try {
        best = Math.min(S.time, Number(localStorage.getItem(KEY)) || Infinity);
        localStorage.setItem(KEY, best);
      } catch {
        /* private mode: don't remember */
      }
      S.mode = 'won';
      S.shot = 0;
      document.exitPointerLock?.();
      hud.won(S.time, best);
    } else {
      thief.flee(46);
      hud.tip(T.tips.bells[S.bells - 1], 4);
    }
  }

  function move(dt) {
    const i = S.mode === 'play' ? input.read(dt) : { x: 0, y: 0, dx: 0, dy: 0, walk: false },
      amount = Math.hypot(i.x, i.y);
    cam.yaw -= i.dx;
    cam.pitch = clamp(cam.pitch + i.dy, -0.45, 1.15);
    S.buffer -= dt;
    S.coyote -= dt;
    S.gust -= dt;
    S.catchTime -= dt;
    S.squash = damp(S.squash, 0, 9, dt);
    const f = Math.atan2(i.x, i.y),
      want = cam.yaw - f,
      target = amount * (i.walk ? WALK : S.tired ? 8.4 : RUN),
      P = S.pos,
      V = S.vel,
      prev = S.yaw;
    let speed = Math.hypot(V.x, V.z);
    if (S.state === 'climb') {
      // Up the wall as long as forward is held and breath lasts
      S.breath -= dt * 0.42;
      V.y = CLIMB;
      P.y += V.y * dt;
      const ax = P.x + Math.sin(S.wall) * 0.75,
        az = P.z + Math.cos(S.wall) * 0.75,
        top = solids.top(ax, az);
      S.stepAt -= dt * 9;
      if (S.stepAt < 0) {
        S.stepAt = 1.5;
        foot(P.x + Math.sin(S.wall) * 0.3, P.y, P.z + Math.cos(S.wall) * 0.3, false);
        sound.play('step', { ground: 'stone', speed: 12 });
      }
      if (P.y > top - 0.25) {
        S.state = 'air';
        V.set(Math.sin(S.wall) * 7.5, 6.2, Math.cos(S.wall) * 7.5);
        S.jumps = 1;
      } else if (amount < 0.2 || Math.cos(want - S.wall) < 0.3 || S.breath <= 0) {
        S.state = 'air';
        V.set(-Math.sin(S.wall) * 2.5, 1, -Math.cos(S.wall) * 2.5);
        if (S.breath <= 0) tired();
      } else if (S.buffer > 0) {
        S.buffer = 0;
        S.state = 'air';
        S.yaw = S.wall + Math.PI;
        V.set(-Math.sin(S.wall) * 11, 9.5, -Math.cos(S.wall) * 11);
        S.jumps = 1;
        sound.play('wallJump');
      }
    } else {
      const air = S.state === 'air';
      if (S.gust > 0) {
        V.x = Math.sin(S.gustDir) * 31;
        V.z = Math.cos(S.gustDir) * 31;
        V.y -= GRAVITY * 0.45 * dt;
      } else {
        if (amount > 0.05) {
          const rate = air ? 5 : 11;
          S.yaw += angle(want - S.yaw) * (1 - Math.exp(-rate * dt));
          const ns =
            speed > target ? damp(speed, target, air ? 0.7 : 5, dt) : Math.min(target, speed + (air ? 16 : 34) * dt);
          const k = 1 - Math.exp(-(air ? 4 : 12) * dt);
          V.x = lerp(V.x, Math.sin(S.yaw) * ns, k);
          V.z = lerp(V.z, Math.cos(S.yaw) * ns, k);
          const l = Math.hypot(V.x, V.z);
          if (l > 0.01) {
            V.x *= ns / l;
            V.z *= ns / l;
          }
        } else {
          const k = Math.exp(-(air ? 0.6 : 9) * dt);
          V.x *= k;
          V.z *= k;
        }
        if (air) V.y -= GRAVITY * (V.y < 0 ? 1.25 : 1) * dt;
      }
      if (S.buffer > 0) {
        if (S.coyote > 0) {
          V.y = JUMP;
          S.state = 'air';
          S.coyote = 0;
          S.buffer = 0;
          S.jumps = 1;
          sound.play('jump');
          foot(P.x, P.y, P.z, P.y < WATER + 0.2, 1.3);
        } else if (S.jumps < 2) {
          V.y = JUMP * 0.94;
          S.jumps = 2;
          S.buffer = 0;
          sound.play('jumpAgain');
          for (let q = 0; q < 12; q++) {
            const a = (q / 12) * 6.28;
            dust.emit({
              x: P.x,
              y: P.y + 0.1,
              z: P.z,
              vx: Math.cos(a) * 3.2,
              vy: -0.6,
              vz: Math.sin(a) * 3.2,
              life: 0.4,
              size: 0.3,
              grow: 1.2,
              color: RUNNER.effect.glideStreak,
              a: 0.8,
            });
          }
        }
      }
      // Move axis by axis; anything higher than a step is a wall
      speed = Math.hypot(V.x, V.z);
      const parts = Math.max(1, Math.ceil((speed * dt) / 0.3));
      let hit = null;
      for (let q = 0; q < parts; q++) {
        const nx = P.x + (V.x * dt) / parts,
          nz = P.z + (V.z * dt) / parts,
          free = (x, z) =>
            solids.top(x + Math.sign(V.x) * 0.25, z, P.y) <= P.y + STEP_UP &&
            solids.top(x, z + Math.sign(V.z) * 0.25, P.y) <= P.y + STEP_UP &&
            solids.top(x, z, P.y) <= P.y + STEP_UP;
        if (free(nx, nz)) {
          P.x = nx;
          P.z = nz;
        } else if (free(nx, P.z)) {
          P.x = nx;
          hit = 'z';
        } else if (free(P.x, nz)) {
          P.z = nz;
          hit = 'x';
        } else hit = 'both';
      }
      if (hit) {
        const wx = hit === 'z' ? 0 : Math.sign(V.x),
          wz = hit === 'x' ? 0 : Math.sign(V.z),
          wall = hit === 'both' ? S.yaw : Math.atan2(wx, wz);
        if (amount > 0.3 && !i.walk && Math.cos(want - wall) > 0.55 && S.breath > 0.08 && !S.tired) {
          S.state = 'climb';
          S.wall = wall;
          S.yaw = wall;
          S.jumps = 0;
          S.gust = 0;
          V.set(0, 0, 0);
        } else {
          if (hit !== 'z') V.x *= 0.2;
          if (hit !== 'x') V.z *= 0.2;
        }
      }
      const lim = HALF - 14;
      P.x = clamp(P.x, -lim, lim);
      P.z = clamp(P.z, -lim, lim);
      if (S.state !== 'climb') {
        // Ground, water, falling
        const solid = solids.top(P.x, P.z, P.y),
          swim = solid < WATER - 0.35,
          fast = speed > 8 && !S.tired,
          floor = swim ? (fast ? WATER : WATER - 0.95) : solid;
        if (S.state === 'air') {
          P.y += V.y * dt;
          if (P.y <= floor && V.y <= 0) {
            const drop = -V.y;
            P.y = floor;
            S.state = 'ground';
            S.jumps = 0;
            V.y = 0;
            if (drop > 7) {
              S.squash = clamp(drop / 30);
              sound.play(swim ? 'splash' : 'land', { ground: 'roof', force: clamp(drop / 28) });
              for (let q = 0; q < 6; q++) foot(P.x, P.y, P.z, swim, 1.4);
            }
          }
        } else if (floor < P.y - 0.55 && !(swim && P.y < WATER + 0.4)) {
          S.state = 'air';
          S.coyote = 0.12;
          V.y = 0;
        } else P.y = damp(P.y, floor, swim ? 9 : 26, dt);
        if (S.state === 'ground') {
          S.coyote = 0.12;
          if (swim && fast) {
            S.breath -= dt * 0.13;
            if (!S.waterTold) {
              S.waterTold = true;
              hud.tip(T.tips.water, 4);
            }
            if (S.breath <= 0) tired();
          } else S.breath += dt * (speed < 6 ? 0.55 : 0.24);
          if (speed > 2) {
            S.stepAt -= speed * dt;
            if (S.stepAt < 0) {
              S.stepAt = swim ? 1.7 : speed > 9 ? 2.7 : 1.9;
              sound.play('step', { ground: swim ? 'water' : 'roof', speed });
              if (speed > 6 || swim) foot(P.x, Math.max(P.y, swim ? WATER : -99), P.z, swim);
            }
          }
        } else S.breath += dt * 0.05;
      }
    }
    S.breath = clamp(S.breath);
    if (S.tired && S.breath > 0.4) S.tired = false;
    S.turn = damp(S.turn, clamp(angle(S.yaw - prev) / Math.max(dt, 1e-3), -5, 5), 9, dt);
    if (S.pos.y < -20) S.pos.y = 5;
    if (input.s.idle > 1.4 && amount > 0.2 && S.state !== 'climb')
      cam.yaw += angle(S.yaw - cam.yaw) * (1 - Math.exp(-1.5 * dt)) * clamp(speed / 10) * (i.y > -0.3 ? 1 : 0);
    hero.root.position.copy(P);
    hero.root.rotation.y = S.yaw;
    hero.root.scale.set(1 + S.squash * 0.12, 1 - S.squash * 0.22, 1 + S.squash * 0.12);
    const sp = Math.hypot(V.x, V.z);
    hero.pose(dt, {
      mode: S.gust > 0 ? 'air' : S.state,
      speed: sp,
      back: clamp((sp - 7) / 4),
      vy: S.gust > 0 ? 2 : V.y,
      turn: S.turn,
      idle: S.clock,
    });
    return sp;
  }
  function tired() {
    S.tired = true;
    hud.tip(T.tips.tired, 3);
  }
  function film(dt, speed) {
    S.shot += dt;
    const wide = innerWidth > innerHeight;
    let fov = 60;
    if (S.mode === 'title') {
      const t = S.shot * 0.05;
      S.yaw = -0.5;
      cam.pos.set(S.pos.x - (wide ? 1.3 : 0.6) + Math.sin(t) * 0.25, 1.05, S.pos.z + 3.7);
      cam.look.set(S.pos.x + (wide ? -1.35 : 0.1), wide ? 1.55 : 0.75, S.pos.z - 1);
      fov = wide ? 54 : 66;
      cam.fresh = true;
    } else if (S.mode === 'won') {
      const a = 0.5 + S.shot * 0.06,
        r = 30;
      cam.pos.set(Math.sin(a) * r + (wide ? -10 : 0), 66 + Math.sin(S.shot * 0.2) * 2, -131 + Math.cos(a) * r + 30);
      cam.look.set(wide ? -14 : 0, 40, -128);
      fov = 62;
      cam.fresh = true;
    } else {
      const P = S.pos,
        tx = P.x,
        ty = P.y + 1.55 + (S.state === 'climb' ? 0.6 : 0),
        tz = P.z,
        want = 5.4 + speed * 0.1,
        cp = Math.cos(cam.pitch),
        dx = -Math.sin(cam.yaw) * cp,
        dy = Math.sin(cam.pitch),
        dz = -Math.cos(cam.yaw) * cp;
      let d = want;
      for (let q = 0.5; q <= want; q += 0.25)
        if (solids.top(tx + dx * q, tz + dz * q, ty + dy * q) > ty + dy * q - 0.3) {
          d = Math.max(0.9, q - 0.35);
          break;
        }
      cam.dist = d < cam.dist ? damp(cam.dist, d, 22, dt) : damp(cam.dist, d, 4, dt);
      const sx = Math.cos(cam.yaw) * -0.45,
        sz = Math.sin(cam.yaw) * 0.45;
      w.set(tx + sx, ty, tz + sz);
      if (cam.fresh) {
        cam.look.copy(w);
        cam.dist = d;
        cam.fresh = false;
      } else {
        cam.look.x = damp(cam.look.x, w.x, 16, dt);
        cam.look.z = damp(cam.look.z, w.z, 16, dt);
        cam.look.y = damp(cam.look.y, w.y, 9, dt);
      }
      cam.pos.set(
        cam.look.x + dx * cam.dist,
        Math.max(
          cam.look.y + dy * cam.dist,
          solids.top(cam.look.x + dx * cam.dist, cam.look.z + dz * cam.dist, cam.look.y) + 0.25,
        ),
        cam.look.z + dz * cam.dist,
      );
      fov = (wide ? 58 : 72) + (calm ? 0 : clamp((speed - 8) / 12) * 11);
    }
    cam.fov = cam.fresh ? fov : damp(cam.fov, fov, 5, dt);
    cam.shake = damp(cam.shake, 0, 6, dt);
    camera.position.copy(cam.pos);
    if (cam.shake > 0.01)
      camera.position.add(v.set(Math.sin(S.clock * 61), Math.sin(S.clock * 73), 0).multiplyScalar(cam.shake * 0.16));
    camera.up.set(0, 1, 0);
    camera.fov = cam.fov;
    camera.lookAt(cam.look);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  function step(dt) {
    S.clock += dt;
    U.uTime.value = S.clock;
    U.uWind.value = damp(U.uWind.value, S.mode === 'title' ? 0.45 : 0.22 + S.bells * 0.3, 0.8, dt);
    const speed = move(dt);
    let d = null;
    if (S.mode === 'play' && !S.free) {
      S.time += dt;
      d = thief.update(dt, S.pos, S.bells, S.clock);
      const dy = Math.abs(thief.pos.y - S.pos.y);
      if (d < (S.gust > 0 ? 2.4 : 1.35) && dy < 2.6 && S.catchTime <= 0) caught();
      else if (d < 12 && !S.gustTold && S.bells === 0) {
        S.gustTold = true;
        hud.tip(T.tips.gust, 4);
      }
    } else thief.p.root.visible = S.mode === 'title' ? false : !S.free && S.mode !== 'won';
    if (S.mode === 'play' && !S.free) thief.p.root.visible = true;
    town.update(dt);
    sky.update();
    dust.update(dt);
    hero.root.updateMatrixWorld(true);
    tails.update(dt, hero.J.chest, S.clock, U.uWind.value);
    film(dt, speed);
    grass.at.copy(S.mode === 'title' || S.mode === 'play' ? S.pos : cam.pos);
    glass?.update(dt);
    sound.scene(dt, {
      music: mood(dt, {
        title: S.mode === 'title',
        ended: S.mode === 'won',
        race: S.mode === 'play' && !S.free && d < 60,
      }),
      speed,
      camera,
    });
    const s = 110 / quality.shadow,
      c = S.mode === 'won' ? v.set(0, 20, -120) : S.pos;
    sun.target.position.set(Math.round(c.x / s) * s, Math.round(c.y), Math.round(c.z / s) * s);
    sun.position.copy(sun.target.position).addScaledVector(U.uSun.value, 150);
    post.u.uRush.value = calm ? 0 : damp(post.u.uRush.value, clamp((speed - 15.5) / 12), 8, dt);
    post.u.uTime.value = S.clock;
    if (S.mode === 'play') {
      hud.tick(dt);
      hud.breath(S.breath, S.tired || S.breath < 0.24);
      hud.chase(d);
      hud.map(S.pos.x, S.pos.z, S.yaw, cam.yaw, S.free ? null : thief.pos);
      hud.grab(!coarse && !input.s.override && document.pointerLockElement !== canvas && S.time > 2);
      if (d !== null) {
        w.copy(thief.pos);
        w.y += 2.15;
        w.project(camera);
        let x = w.x,
          y = w.y;
        const back = w.z > 1;
        if (back) {
          x = -x;
          y = -1;
        }
        const edge = back || Math.abs(x) > 0.9 || Math.abs(y) > 0.86;
        if (edge) {
          const k = Math.max(Math.abs(x) / 0.9, Math.abs(y) / 0.8, back ? 0 : 1);
          x /= k || 1;
          y /= k || 1;
        }
        hud.arrow({
          x: ((x + 1) / 2) * innerWidth,
          y: ((1 - y) / 2) * innerHeight,
          a: edge ? Math.atan2(-x, -y) + (y > 0 ? 0 : 0) : 0,
          edge,
        });
      } else hud.arrow(null);
    }
  }
  let ratio = Math.min(devicePixelRatio, quality.ratio);
  const resize = () => {
    const a = innerWidth,
      b = innerHeight;
    renderer.setPixelRatio(ratio);
    renderer.setSize(a, b, false);
    camera.aspect = a / b;
    post.resize(a, b, ratio);
    dust.uScale.value = (b * ratio) / (2 * Math.tan((60 * Math.PI) / 360));
  };
  addEventListener('resize', resize);
  resize();
  const draw = (dt) => {
    renderer.info.reset();
    step(dt);
    post.render();
  };
  let manual = false,
    last = 0,
    n = 0,
    sum = 0;
  reset();
  thief.S.on = false;
  hud.load(0.95);
  await pause();
  draw(1 / 60);
  hud.load(1);
  S.mode = 'title';
  hud.mode('title');
  renderer.setAnimationLoop((ts) => {
    const real = Math.min(0.5, (ts - last) / 1000);
    last = ts;
    if (manual || document.hidden) return;
    draw(clamp(real, 0.001, 0.05));
    if (real > 0.12) return;
    sum += real;
    if (++n >= 90) {
      if (sum / n > 1 / 48 && ratio > 0.8) {
        ratio = Math.max(0.8, ratio * 0.86);
        resize();
      }
      n = sum = 0;
    }
  });
  document.addEventListener('visibilitychange', () => (document.hidden ? sound.suspend() : sound.resume()));
  if (params.has('test')) {
    window.G = {
      sound,
      THREE,
      S,
      U,
      cam,
      scene,
      camera,
      renderer,
      post,
      hero,
      thief,
      solids,
      input,
      hud,
      act,
      start,
      step,
      draw,
      town,
      terrain,
      manual: (m) => (manual = m),
    };
    await import('./dev/runner.js');
  }
  void smooth;
}
main().catch((e) => {
  console.error(e);
  document.body.dataset.mode = 'failed';
  document.querySelector('#load-text').textContent = T.failed;
});
