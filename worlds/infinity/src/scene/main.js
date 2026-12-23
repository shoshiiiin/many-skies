// "Paper Dragon" scene: roof run, leap in front of the sun, technique against the echo. Everything is computed live.
import { WORDS } from './language.js';
import * as THREE from 'three';
import { U } from '../toon.js';
import { clamp, lerp, smooth } from '../noise.js';
import { loadClips } from '../rpg/clips.js';
import { createHero } from '../rpg/hero.js';
import { createDust } from '../fx.js';
import { createCinema } from './film.js';
import { createStage, STAGE, ROOFS } from './set.js';
import { wearOutfit } from './dress.js';
import { makeEcho } from './foe.js';
import { createTechnique, createImpact } from './technique.js';
import { SCENE } from '../palette/scene.js';
const T = { jump: 3.4, land: 4.55, stop: 5.4, echo: 5.7, charge: 7.0, dash: 8.35, release: 8.75, hit: 9.15, end: 15.2 },
  SPEED = 9,
  X0 = -36,
  XJ = X0 + SPEED * T.jump,
  XL = 5.4,
  XS = 9.2,
  FOE = 20.5,
  FOE_HIT = 15.6,
  Y0 = ROOFS[0].y,
  Y1 = ROOFS[1].y,
  STEP = 1 / 60,
  calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const params = new URLSearchParams(location.search),
  $ = (s) => document.querySelector(s),
  pause = () => new Promise((r) => setTimeout(r, 16));
/** Slow motion as a function of scene time. */
const pace = (t) => {
  if (t > T.jump + 0.32 && t < T.jump + 0.8) return 0.34;
  if (t >= T.hit && t < T.hit + 0.035) return 0.12;
  if (t >= T.hit + 0.035 && t < T.hit + 0.6) return 0.36;
  return 1;
};
const heroX = (t) =>
  t < T.jump
    ? X0 + SPEED * t
    : t < T.land
      ? lerp(XJ, XL, (t - T.jump) / (T.land - T.jump))
      : lerp(XL, XS, 1 - (1 - clamp((t - T.land) / (T.stop - T.land))) ** 2.2);
const heroY = (t) => {
  if (t < T.jump) return Y0;
  if (t > T.land) return Y1;
  const k = (t - T.jump) / (T.land - T.jump);
  return lerp(Y0, Y1, k) + 4 * 2.25 * k * (1 - k);
};
const foeX = (t) =>
  t < T.dash
    ? FOE
    : t < T.hit
      ? lerp(FOE, FOE_HIT, ((t - T.dash) / (T.hit - T.dash)) ** 1.3)
      : FOE_HIT + 4.2 * (1 - Math.exp(-2.4 * (t - T.hit)));
/** Animation sequence with smooth transitions: [start, clip, speed, start time, loop, cross-fade]. */
const HERO = [
  [0, 'Sprint_Loop', 1.45, 0, true, 0.1],
  [T.jump - 0.08, 'NinjaJump_Start', 1.25, 0.12, false, 0.1],
  [T.jump + 0.42, 'NinjaJump_Idle_Loop', 1, 0, true, 0.22],
  [T.land - 0.05, 'NinjaJump_Land', 0.85, 0.06, false, 0.1],
  [T.stop + 0.25, 'Idle_Loop', 1, 0, true, 0.35],
  [T.charge, 'Spell_Simple_Enter', 0.55, 0, false, 0.3],
  [T.release - 0.1, 'Spell_Simple_Shoot', 0.8, 0, false, 0.1],
  [T.release + 0.75, 'Spell_Simple_Exit', 0.6, 0, false, 0.3],
  [T.release + 1.6, 'Idle_Loop', 0.8, 0, true, 0.6],
];
const ECHO = [
  [0, 'NinjaJump_Land', 0.55, 0.05, false, 0.1],
  [T.echo + 1.5, 'Idle_Loop', 0.7, 0, true, 0.5],
  [T.dash, 'Sprint_Loop', 1.5, 0, true, 0.12],
  [T.hit, 'Hit_Knockback', 0.9, 0, false, 0.05],
];
function layers(list, t, clock0 = 0) {
  let i = 0;
  while (i + 1 < list.length && t >= list[i + 1][0]) i++;
  const one = ([start, clip, rate, from, loop], w) => ({
      clip,
      t: from + Math.max(0, t - Math.max(start, clock0)) * rate,
      loop,
      w,
    }),
    now = list[i],
    k = i ? smooth(0, now[5], t - now[0]) : 1;
  return k < 1 ? [one(list[i - 1], 1 - k), one(now, k)] : [one(now, 1)];
}
function shot(t, h, sun, o) {
  // Camera in stage coordinates
  const set = (px, py, pz, lx, ly, lz, fov, roll = 0) => {
      o.pos.set(px, py, pz);
      o.look.set(lx, ly, lz);
      o.fov = fov;
      o.roll = roll;
    },
    y1 = Y1;
  if (t < 1.75) {
    const k = t / 1.75;
    set(h.x + 3 - k * 1.6, 3.0 - k * 0.9, 10.2 - k * 2.2, h.x + 1.5, 2.3 - k * 0.95, 0, 37);
    o.id = 0;
  } else if (t < 2.6) {
    const k = (t - 1.75) / 0.85;
    set(h.x + 3.6 - k * 0.6, 0.62, 2.35, h.x + 0.2, 1.0, 0, 36, 0.05);
    o.id = 1;
  } else if (t < T.jump + 0.12) {
    const k = (t - 2.6) / (T.jump - 2.48);
    set(h.x - 3.6 + k * 0.5, 1.45 - k * 0.55, 1.5, h.x + 5, 1.15 + k * 0.5, -0.9, 48, -0.04);
    o.id = 2;
  } else if (t < T.land) {
    const k = (t - T.jump) / (T.land - T.jump),
      a = [lerp(XJ, XL, 0.5), lerp(Y0, Y1, 0.5) + 2.25 + 0.85],
      d = 7.6 - k * 0.8;
    set(a[0] - sun.x * d, a[1] - sun.y * d, -sun.z * d, h.x * 0.45 + a[0] * 0.55, lerp(a[1], h.y + 0.9, 0.35), 0, 43);
    o.id = 3;
  } else if (t < T.stop + 0.1) {
    const k = (t - T.land) / (T.stop - T.land);
    set(12.6, y1 + 0.42, 2.7 - k * 0.3, h.x, y1 + 0.72, 0, 36 - k * 5, 0.06);
    o.id = 4;
  } else if (t < T.charge - 0.05) {
    const k = (t - T.stop) / (T.charge - T.stop);
    set(XS - 2.7 + k * 0.5, y1 + 1.72, 1.35 - k * 0.12, FOE - 5, y1 + 1.38, -0.5, 33);
    o.id = 5;
  } else if (t < T.charge + 0.8) {
    const k = (t - T.charge) / 0.8;
    set(XS + 1.5 - k * 0.16, y1 + 1.34, 1.05, XS + 0.05, y1 + 1.36, 0, 24, 0.03);
    o.id = 6;
  } else if (t < T.release) {
    const k = (t - T.charge - 0.8) / (T.release - T.charge - 0.8),
      a = 1.95 - k * 0.75;
    set(XS + Math.cos(a) * 6.2, y1 + 0.75 + k * 0.4, Math.sin(a) * 6.2, XS, y1 + 1.35, 0, 44 + k * 4, -0.03);
    o.id = 7;
  } else if (t < T.hit) {
    const k = (t - T.release) / (T.hit - T.release);
    set(XS + 1.2 + k * 3.6, y1 + 0.95, 6.8, XS + 2.4 + k * 3.6, y1 + 1.45, 0, 52, -0.05);
    o.id = 8;
  } else if (t < T.hit + 0.95) {
    const k = (t - T.hit) / 0.95;
    set(FOE_HIT - 2.6 - k * 0.9, y1 + 0.75, 5.6 + k * 1.2, FOE_HIT + 0.9, y1 + 1.65, 0, 48, 0.05);
    o.id = 9;
  } else {
    const k = smooth(T.hit + 0.95, T.end - 0.6, t);
    set(
      XS - 0.9 - sun.x * (4.2 + k * 3.4),
      y1 + 0.75 + k * 0.75,
      -sun.z * (4.2 + k * 3.4),
      XS + 0.85,
      y1 + 1.3 + k * 0.95,
      -0.6,
      42 + k * 4,
    );
    o.id = 10;
  }
  return o;
}
async function main() {
  const canvas = $('#view'),
    coarse = matchMedia('(pointer:coarse)').matches,
    renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.info.autoReset = false;
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(40, 1, 0.12, 1400);
  U.uSun.value.set(0.36, 0.25, -0.9).normalize();
  U.uWind.value = 0.7;
  const sunDir = U.uSun.value;
  const sun = new THREE.DirectionalLight(SCENE.light.sun, 4.4),
    hemi = new THREE.HemisphereLight(SCENE.light.sky, SCENE.light.ground, 1.7),
    fill = new THREE.DirectionalLight(SCENE.light.fill, 0.62);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(coarse ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 12, bottom: -10, near: 1, far: 90 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target, hemi, fill, fill.target);
  const bar = $('#load i'),
    load = async (v) => {
      bar.style.transform = `scaleX(${v})`;
      await pause();
    };
  await load(0.1);
  const [clips] = await Promise.all([loadClips()]),
    stage = createStage(scene);
  await load(0.5);
  const hero = await createHero(clips);
  await load(0.75);
  const foe = await createHero(clips);
  await load(0.9);
  const outfit = wearOutfit(hero),
    echo = makeEcho(foe),
    from = new THREE.Vector3(XS, Y1, 0),
    to = new THREE.Vector3(FOE_HIT, Y1 + 1.35, 0),
    tech = createTechnique(stage.group, from, to),
    impact = createImpact(stage.group, to, Y1 - 0.2),
    dustGroup = new THREE.Group(),
    dust = createDust(dustGroup),
    cine = createCinema(renderer, scene, camera);
  stage.group.add(hero.root, foe.root, dustGroup);
  hero.root.rotation.y = Math.PI / 2;
  foe.root.rotation.y = -Math.PI / 2;
  const S = { t: 0, clock: 0, playing: false, stepAt: 0, drag: [0, 0], held: false, last: -1 },
    cam = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 40, roll: 0, id: -1 },
    wind = new THREE.Vector3(),
    fw = new THREE.Vector3(),
    h = { x: 0, y: 0 },
    off = new THREE.Vector3(),
    sph = new THREE.Spherical();
  const puff = (x, y, z, n, o = {}) => {
      for (let i = 0; i < n; i++)
        dust.emit({
          x: x + (Math.random() - 0.5) * 0.4,
          y: y + 0.06,
          z: z + (Math.random() - 0.5) * 0.4,
          vx: (Math.random() - 0.7) * (o.v ?? 1.6),
          vy: 0.4 + Math.random() * (o.up ?? 0.9),
          vz: (Math.random() - 0.5) * (o.v ?? 1.6),
          life: 0.45 + Math.random() * 0.4,
          size: (o.size ?? 0.22) * (0.7 + Math.random() * 0.6),
          grow: 1.8,
          color: SCENE.light.dust,
          a: 0.5,
        });
    },
    crossed = (at, a, b) => a < at && b >= at;
  function advance(dt) {
    const a = S.t,
      t = (S.t = Math.min(T.end, a + dt));
    S.clock += dt;
    U.uTime.value = S.clock;
    h.x = heroX(t);
    h.y = heroY(t);
    hero.root.position.set(h.x, h.y, 0);
    const air = t > T.jump && t < T.land,
      run = t < T.jump + 0.2,
      vx = t < T.land ? SPEED : (heroX(t + 0.01) - h.x) / 0.01;
    const charging = smooth(T.charge + 0.5, T.release, t) * (1 - smooth(T.release + 0.2, T.release + 1.2, t));
    hero.pose(dt, layers(HERO, t), {
      arms: run ? smooth(0, 0.2, t + 0.3) * (1 - smooth(T.jump - 0.1, T.jump + 0.2, t)) : 0,
      mood: {
        angry: 0.25 + 0.55 * smooth(T.echo + 0.6, T.charge, t) * (1 - smooth(T.hit + 0.6, T.hit + 1.6, t)),
        relaxed: smooth(T.hit + 1.6, T.hit + 2.6, t) * 0.35,
      },
    });
    wind.set(
      -1.6 + Math.sin(S.clock * 1.3) * 0.8,
      air ? 5 : charging * 9,
      -vx * 1.5 -
        2.4 +
        charging * Math.sin(S.clock * 11) * 7 +
        (t > T.release ? -11 * Math.exp(-3.5 * (t - T.release)) : 0),
    );
    outfit.update(dt, wind);
    foe.root.visible = t > T.echo && t < T.hit + 1.6;
    const fx = foeX(t);
    foe.root.position.set(fx, Y1 - 0.05 + (t > T.hit ? 0.7 * Math.sin(Math.min(Math.PI, (t - T.hit) * 2.2)) : 0), 0);
    echo.uGone.value = t < T.hit ? 1 - smooth(T.echo, T.echo + 1.35, t) : smooth(0.06, 1.15, t - T.hit);
    if (foe.root.visible) {
      foe.pose(dt, layers(ECHO, t, T.echo), { arms: smooth(T.dash, T.dash + 0.15, t) * (t < T.hit ? 1 : 0) });
      fw.set(0.8, 1.5, t > T.dash && t < T.hit ? -16 : -2.5);
      echo.update(dt, fw);
    }
    const P = tech.path,
      headAt =
        t < T.charge + 0.45
          ? -1
          : t < T.release
            ? P.coil * smooth(T.charge + 0.45, T.release + 0.12, t) * 1.0
            : t < T.hit
              ? lerp(
                  P.coil * smooth(T.charge + 0.45, T.release + 0.12, T.release),
                  P.hit,
                  ((t - T.release) / (T.hit - T.release)) ** 1.25,
                )
              : P.hit + (P.total + 8 - P.hit) * (1 - Math.exp(-0.42 * (t - T.hit))) * 1.05;
    tech.update(
      headAt,
      clamp((t - T.charge) / 1.15),
      t - T.hit - 0.9,
      headAt > 0 ? 1 - smooth(T.hit + 0.8, T.hit + 2.4, t) * 0.75 : 0,
      S.clock,
    );
    impact.update(t - T.hit);
    if (run && t < T.jump && t > S.stepAt) {
      S.stepAt = t + 0.225;
      puff(h.x - 0.15, h.y, (Math.random() - 0.5) * 0.3, 3);
    }
    if (crossed(T.jump, a, t)) puff(XJ, Y0, 0, 14, { v: 3 });
    if (crossed(T.land, a, t)) puff(XL, Y1, 0, 26, { v: 4.5, up: 1.6, size: 0.3 });
    if (t > T.land && t < T.stop && Math.random() < dt * 60) puff(h.x + 0.3, Y1, 0, 2, { v: 2.4 });
    if (crossed(T.release, a, t)) puff(XS, Y1, 0, 30, { v: 7, up: 1.4, size: 0.36 });
    if (crossed(T.hit, a, t)) puff(FOE_HIT, Y1, 0, 46, { v: 9, up: 3.4, size: 0.5 });
    if (charging > 0.1 && t < T.release && Math.random() < dt * 40) puff(XS, Y1, 0, 1, { v: 5 });
    dust.update(dt);
    stage.update(dt);
  }
  function frame() {
    const t = S.t;
    shot(t, h, sunDir, cam);
    const jolt = calm
        ? 0
        : 0.012 +
          0.1 * Math.exp(-7 * Math.abs(t - T.land)) * (t > T.land) +
          0.34 * Math.exp(-3.8 * Math.max(0, t - T.hit)) * (t > T.hit) +
          0.05 * smooth(T.charge + 0.8, T.release, t) * (t < T.hit) +
          (cam.id < 3 ? 0.02 : 0),
      c = S.clock;
    cam.pos.x += Math.sin(c * 31) * jolt * 0.5 + Math.sin(c * 1.7) * 0.012;
    cam.pos.y += Math.sin(c * 37 + 2) * jolt * 0.6 + Math.sin(c * 2.1) * 0.01;
    off.copy(cam.pos).sub(cam.look);
    if (S.drag[0] || S.drag[1]) {
      sph.setFromVector3(off);
      sph.theta -= S.drag[0];
      sph.phi = clamp(sph.phi - S.drag[1], 0.35, 1.72);
      off.setFromSpherical(sph);
    }
    const portrait = innerWidth < innerHeight;
    camera.position.copy(cam.look).add(off).add(STAGE);
    camera.up.set(Math.sin(cam.roll), Math.cos(cam.roll), 0);
    camera.lookAt(fw.copy(cam.look).add(STAGE));
    camera.fov = portrait ? Math.min(74, cam.fov * 1.45) : cam.fov;
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const focus = fw.set(cam.id >= 8 && cam.id < 10 ? 13 : h.x, h.y, 0).add(STAGE);
    sun.target.position.copy(focus);
    sun.position.copy(sunDir).multiplyScalar(45).add(focus);
    fill.target.position.copy(focus);
    fill.position.copy(camera.position).add(off.set(0, 3, 0));
    dust.uScale.value = renderer.domElement.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
    const L = cine.look,
      dh = t - T.hit;
    L.uInk.value = !calm && dh >= 0 && dh < 0.035 ? (dh < 0.017 ? 0.4 : 1) : 0;
    L.uFlash.value = dh >= 0.035 ? (calm ? 0.25 : 0.9) * Math.exp(-16 * (dh - 0.035)) : 0;
    L.uRush.value = calm ? 0 : cam.id === 8 ? 1 : cam.id === 2 ? 0.45 : 0;
    L.uFade.value = Math.max(1 - smooth(0, 0.4, t), smooth(T.end - 0.7, T.end, t) * 0);
    L.uBars.value = portrait ? 0 : 1;
    cine.render();
  }
  const resize = () => {
    const r = Math.min(devicePixelRatio, coarse ? 1.5 : 2);
    renderer.setPixelRatio(r);
    renderer.setSize(innerWidth, innerHeight, false);
    cine.resize(innerWidth, innerHeight, r);
    if (S.last >= 0) frame();
  };
  const seek = (t) => {
    S.t = 0;
    S.clock = 0;
    S.stepAt = 0;
    const from0 = Math.max(0, t - 1.6);
    S.t = from0;
    let left = t - from0;
    while (left > 1e-6) {
      const d = Math.min(STEP, left);
      advance(d);
      left -= d;
    }
    if (t <= 0) advance(1e-6);
  };
  const play = $('#play'),
    again = $('#again'),
    line = $('#line'),
    sync = () => {
      play.textContent = S.playing ? WORDS.pause : WORDS.play;
      document.body.dataset.playing = S.playing;
    };
  line.max = T.end;
  const showLevel = () => line.style.setProperty('--level', line.value / line.max);
  play.onclick = () => {
    if (S.t >= T.end) seek(0);
    S.playing = !S.playing;
    sync();
  };
  again.onclick = () => {
    seek(0);
    S.drag = [0, 0];
    S.playing = true;
    sync();
  };
  line.oninput = () => {
    S.playing = false;
    showLevel();
    seek(Number(line.value));
    sync();
    frame();
  };
  let from2 = null;
  canvas.addEventListener('pointerdown', (e) => {
    from2 = [e.clientX, e.clientY];
    S.held = true;
    canvas.setPointerCapture?.(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!from2) return;
    S.drag[0] += (e.clientX - from2[0]) * 0.006;
    S.drag[1] += (e.clientY - from2[1]) * 0.004;
    from2 = [e.clientX, e.clientY];
  });
  for (const n of ['pointerup', 'pointercancel'])
    canvas.addEventListener(n, () => {
      from2 = null;
      S.held = false;
    });
  addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'BUTTON') return;
    if (e.code === 'Space') {
      e.preventDefault();
      play.click();
    }
    if (e.code === 'KeyR') again.click();
  });
  resize();
  addEventListener('resize', resize);
  seek(calm ? 8.6 : 0);
  S.last = 0;
  frame();
  await load(1);
  document.body.dataset.mode = 'ready';
  S.playing = !calm && !params.has('still');
  sync();
  let last = 0,
    manual = params.has('still');
  renderer.setAnimationLoop((now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (manual || document.hidden) return;
    if (!S.held && S.playing) S.drag = S.drag.map((v) => (Math.abs(v) < 0.001 ? 0 : v * Math.exp(-2.2 * dt)));
    if (S.playing) {
      advance(dt * (calm ? 1 : pace(S.t)));
      line.value = S.t;
      showLevel();
      if (S.t >= T.end) {
        S.playing = false;
        sync();
      }
    } else if (S.t >= T.end) {
      S.clock += dt;
    }
    frame();
  });
  window.V = {
    T,
    S,
    cam,
    hero,
    foe,
    camera,
    renderer,
    scene,
    outfit,
    echo,
    cine,
    show(t, d = [0, 0]) {
      manual = true;
      S.drag = d;
      seek(t);
      frame();
    },
    look(p, l, fov) {
      camera.position.set(...p).add(STAGE);
      camera.up.set(0, 1, 0);
      camera.fov = fov;
      camera.updateProjectionMatrix();
      camera.lookAt(new THREE.Vector3(...l).add(STAGE));
      camera.updateMatrixWorld();
      cine.render();
    },
    tick(dt) {
      advance(dt * pace(S.t));
      frame();
    },
    live() {
      manual = false;
    },
  };
}
main().catch((e) => {
  console.error(e);
  document.body.dataset.mode = 'failed';
});
