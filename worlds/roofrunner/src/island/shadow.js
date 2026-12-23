// The hero's second shadow: her body laid flat on the ground, cast from a direction no light comes from.
import * as THREE from 'three';
import { U } from '../toon.js';
import { mirror } from './doubles.js';
export function createShadow(hero, solids, turn) {
  const uN = { value: new THREE.Vector3(0, 1, 0) },
    uD = { value: 0 },
    uDir = { value: new THREE.Vector3() },
    uShow = { value: 1 },
    up = new THREE.Vector3(0, 1, 0),
    n = new THREE.Vector3();
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    blending: THREE.CustomBlending,
    blendEquation: THREE.MinEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    uniforms: { uN, uD, uDir, uShow, uMoon: U.uMoon },
    vertexShader: `#include <common>
#include <skinning_pars_vertex>
uniform vec3 uN,uDir; uniform float uD; void main(){ vec3 transformed=position;
#include <skinbase_vertex>
#include <skinning_vertex>
vec3 w=(modelMatrix*vec4(transformed,1.)).xyz; float h=max(dot(uN,w)-uD,0.); w-=uDir*h/dot(uN,uDir); w+=uN*.035; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader:
      'uniform float uMoon,uShow; void main(){ gl_FragColor=vec4(mix(vec3(1.),mix(vec3(.13,.1,.3),vec3(.02,.03,.11),uMoon),uShow),1.); }',
  });
  const twin = mirror(hero.vrm.scene, material, 2);
  let on = true;
  return {
    set on(v) {
      on = v;
      if (!v) twin.show(false);
    },
    get on() {
      return on;
    },
    update(S) {
      if (!on) return;
      const s = U.uSun.value,
        a = Math.atan2(s.x, s.z) + turn,
        y = solids.top(S.pos.x, S.pos.z, S.pos.y + 0.6),
        e = 0.7;
      uShow.value = Math.max(0, 1 - Math.max(0, S.pos.y - y) / 14);
      twin.show(uShow.value > 0.02);
      if (uShow.value <= 0.02) return;
      const dx = solids.top(S.pos.x + e, S.pos.z, y + 1) - solids.top(S.pos.x - e, S.pos.z, y + 1),
        dz = solids.top(S.pos.x, S.pos.z + e, y + 1) - solids.top(S.pos.x, S.pos.z - e, y + 1);
      n.set(-dx, 2 * e, -dz).normalize();
      if (n.y < 0.72) n.copy(up);
      uN.value.lerp(n, 0.25).normalize();
      uD.value = uN.value.x * S.pos.x + uN.value.y * y + uN.value.z * S.pos.z;
      uDir.value.set(Math.sin(a) * 0.86, 0.62, Math.cos(a) * 0.86).normalize();
    },
  };
}
