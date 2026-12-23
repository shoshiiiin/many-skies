// Open-world lighting: blend day and night, keep the hero's shadow following steadily.
import * as THREE from 'three';
import { U } from '../toon.js';
import { lerp } from '../noise.js';
export const LIGHT = {
  tag: { sun: '#ffdca6', power: 3.05, sky: '#8fbdf2', ground: '#7d9a58', hemi: 1.2, fill: '#ffe2c4', fillPower: 0.22 },
  nacht: { sun: '#a8c6ff', power: 2.5, sky: '#4f66cc', ground: '#2f3f7c', hemi: 1.35, fill: '#9fb4ff', fillPower: 0.4 },
};
const REACH = 46;
export function createLights(scene, { touch, forest, grass }) {
  const sun = new THREE.DirectionalLight('#fff', 4),
    hemi = new THREE.HemisphereLight('#fff', '#fff', 1.7),
    fill = new THREE.DirectionalLight('#fff', 0.5),
    size = touch ? 1024 : 2048;
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(size);
  Object.assign(sun.shadow.camera, { left: -REACH, right: REACH, top: REACH, bottom: -REACH, near: 1, far: 320 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.08;
  scene.add(sun, sun.target, hemi, fill, fill.target);
  const c = new THREE.Color(),
    right = new THREE.Vector3(),
    up = new THREE.Vector3(),
    at = new THREE.Vector3(),
    texel = (REACH * 2) / size,
    mix = (t, a, b, k) => t.set(a).lerp(c.set(b), k),
    far = forest.far.material.uniforms,
    share = new THREE.Color();
  return {
    sun,
    update(moon, focus, camera) {
      const a = LIGHT.tag,
        b = LIGHT.nacht,
        dir = U.uSun.value;
      mix(sun.color, a.sun, b.sun, moon);
      sun.intensity = lerp(a.power, b.power, moon);
      mix(hemi.color, a.sky, b.sky, moon);
      mix(hemi.groundColor, a.ground, b.ground, moon);
      hemi.intensity = lerp(a.hemi, b.hemi, moon);
      mix(fill.color, a.fill, b.fill, moon);
      fill.intensity = lerp(a.fillPower, b.fillPower, moon);
      // Snap to shadow texels, otherwise the edges flicker while running
      right.set(dir.z, 0, -dir.x).normalize();
      up.crossVectors(dir, right).normalize();
      const u = Math.round(focus.dot(right) / texel) * texel,
        v = Math.round(focus.dot(up) / texel) * texel,
        w = focus.dot(dir);
      at.set(0, 0, 0).addScaledVector(right, u).addScaledVector(up, v).addScaledVector(dir, w);
      sun.target.position.copy(at);
      sun.position.copy(dir).multiplyScalar(150).add(at);
      fill.target.position.copy(focus);
      fill.position.copy(camera.position);
      fill.position.y += 3;
      // Distant forest and grass do their own shading but get the same light
      share.copy(sun.color).multiplyScalar(sun.intensity / Math.PI);
      far.uSunlight.value.copy(share);
      far.uAmbient.value
        .copy(hemi.color)
        .lerp(hemi.groundColor, 0.4)
        .multiplyScalar(hemi.intensity / Math.PI);
      for (const g of grass) {
        g.m.material.uniforms.uSunlight.value.copy(share);
        g.m.material.uniforms.uAmbient.value
          .copy(hemi.color)
          .lerp(hemi.groundColor, 0.25)
          .multiplyScalar(hemi.intensity / Math.PI);
      }
    },
  };
}
