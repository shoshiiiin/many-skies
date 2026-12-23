// Open-world camera: follows smoothly, pulls back at speed and while gliding, and stops short of walls.
import * as THREE from 'three';
import { clamp, damp, angle, smooth } from '../noise.js';
export function createCamera(camera, { solids, S, foes, state, input, touch, calm }) {
  const cam = {
      yaw: Math.PI,
      pitch: 0.12,
      dist: 6,
      pos: new THREE.Vector3(),
      look: new THREE.Vector3(),
      fov: 58,
      fresh: true,
    },
    v = new THREE.Vector3(),
    w = new THREE.Vector3();
  function blocked(x, y, z, dx, dy, dz, want) {
    for (let q = 0.5; q <= want; q += 0.3)
      if (solids.top(x + dx * q, z + dz * q, y + dy * q) > y + dy * q - 0.28) return Math.max(0.9, q - 0.4);
    return want;
  }
  function follow(dt, wide) {
    const P = S.pos,
      target = foes.nearest(P, 16);
    if (target && input.s.idle > 1.1 && (touch || input.s.loose))
      cam.yaw += angle(Math.atan2(target.pos.x - P.x, target.pos.z - P.z) - cam.yaw) * (1 - Math.exp(-2.4 * dt));
    else if (input.s.idle > 1.6 && S.speed > 5 && S.state !== 'climb')
      cam.yaw += angle(S.yaw - cam.yaw) * (1 - Math.exp(-1.2 * dt)) * (state.lastMove?.y > -0.3 ? 1 : 0);
    const big = foes.active.some((f) => f.boss),
      want = (S.glide ? 7.5 : big ? 8 : foes.fighting ? 6.2 : 5.2) + S.speed * 0.13 + (S.state === 'climb' ? 2 : 0),
      cp = Math.cos(cam.pitch),
      dx = -Math.sin(cam.yaw) * cp,
      dy = Math.sin(cam.pitch),
      dz = -Math.cos(cam.yaw) * cp;
    w.set(P.x - Math.cos(cam.yaw) * 0.5, P.y + (S.glide ? 1.9 : 1.5), P.z + Math.sin(cam.yaw) * 0.5);
    const d = blocked(w.x, w.y, w.z, dx, dy, dz, want);
    if (cam.fresh) {
      cam.look.copy(w);
      cam.dist = d;
      cam.fresh = false;
    } else {
      cam.dist = damp(cam.dist, d, d < cam.dist ? 20 : 3.2, dt);
      cam.look.x = damp(cam.look.x, w.x, 17, dt);
      cam.look.z = damp(cam.look.z, w.z, 17, dt);
      cam.look.y = damp(cam.look.y, w.y, S.state === 'ground' ? 9 : 7, dt);
    }
    cam.pos.set(cam.look.x + dx * cam.dist, cam.look.y + dy * cam.dist, cam.look.z + dz * cam.dist);
    cam.pos.y = Math.max(cam.pos.y, solids.top(cam.pos.x, cam.pos.z, cam.look.y) + 0.3, -0.5);
    return (wide ? 57 : 74) + (calm ? 0 : clamp((S.speed - 9) / 11) * 11);
  }
  return {
    cam,
    update(dt) {
      const wide = innerWidth > innerHeight,
        P = S.pos;
      let fov = 58,
        cut = true;
      if (state.preview) {
        S.turnTo = 0.5;
        cam.pos.set(P.x + (wide ? 0.55 : 0), P.y + 1.15, P.z + 3);
        cam.look.set(P.x + (wide ? 0.75 : 0), P.y + (wide ? 0.95 : 0.5), P.z);
        fov = wide ? 40 : 58;
      } else if (document.body.dataset.mode === 'title') {
        const t = state.clock * 0.04,
          a = 0.42 + Math.sin(t) * 0.06;
        cam.pos.set(P.x + Math.sin(a) * 6.2, P.y + 2.1, P.z + Math.cos(a) * 6.2);
        cam.look.set(P.x - (wide ? 1.9 : 0), P.y + 1.9, P.z - 3);
        fov = wide ? 54 : 70;
      } else if (state.film) {
        const f = state.film;
        f.t += dt;
        const k = smooth(0, f.dur, f.t);
        cam.pos.lerpVectors(v.set(...f.from), w.set(...f.to), k);
        cam.look.set(...f.look);
        fov = (f.fov ?? 50) * (wide ? 1 : 1.3);
      } else if (state.shot) {
        const s = state.shot;
        v.set(...s.l);
        w.set(...s.p).sub(v);
        const l = w.length();
        w.divideScalar(l);
        const d = s.free ? l : blocked(v.x, v.y, v.z, w.x, w.y, w.z, l);
        cam.pos.copy(v).addScaledVector(w, d);
        cam.look.copy(v);
        fov = s.fov * (wide ? 1 : 1.35);
      } else {
        fov = follow(dt, wide);
        cut = false;
      }
      if (cut) cam.fresh = true;
      cam.fov = cut ? fov : damp(cam.fov, fov, 5, dt);
      camera.position.copy(cam.pos);
      if (state.shake > 0.01)
        camera.position.add(
          v.set(Math.sin(state.clock * 61), Math.sin(state.clock * 73), 0).multiplyScalar(state.shake * 0.2),
        );
      camera.fov = cam.fov;
      camera.lookAt(cam.look);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    },
  };
}
