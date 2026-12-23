// Second bodies: draw the hero again in the current pose, somewhere else, larger or flat. Costs no second skeleton.
import * as THREE from 'three';
import { U, ink } from '../toon.js';
const triangles = (g) => (g.index?.count ?? g.attributes.position.count) / 3,
  FACE = /FaceMouth|Eye|Brow/,
  tiny = (o) =>
    [o.material].flat().some((m) => FACE.test(m.name)) || (triangles(o.geometry) > 0 && triangles(o.geometry) < 170);
/** Attaches to every visible part of the character a counterpart with its own material; show() picks up hairstyle and jewellery.
 *  rough: leave out face parts and small bits that nobody sees on a shadow figure. */
export function mirror(root, material, order = 0, rough = false) {
  const pairs = [];
  root.traverse((o) => {
    if (
      o.isMesh &&
      !o.userData.twin &&
      o.material !== ink &&
      !(o.material.type === 'ShaderMaterial' && o.material.side === THREE.BackSide) &&
      !(rough && tiny(o))
    )
      pairs.push({ o });
  });
  for (const p of pairs) {
    const { o } = p,
      m = o.isSkinnedMesh ? new THREE.SkinnedMesh(o.geometry, material) : new THREE.Mesh(o.geometry, material);
    if (o.isSkinnedMesh) m.bind(o.skeleton, o.bindMatrix);
    m.userData.twin = true;
    m.frustumCulled = false;
    m.renderOrder = order;
    m.visible = false;
    o.parent.add(m);
    p.m = m;
  }
  return {
    show(on) {
      for (const { o, m } of pairs) {
        m.visible = on && o.visible;
        if (on) {
          m.geometry = o.geometry;
          if (!o.isSkinnedMesh) {
            m.position.copy(o.position);
            m.quaternion.copy(o.quaternion);
            m.scale.copy(o.scale);
          }
        }
      }
    },
  };
}
const VERT = `#include <common>
#include <skinning_pars_vertex>
uniform vec3 uFrom,uAt; uniform float uTurn,uSize; varying vec3 n,p; varying float vH;
void main(){ vec3 transformed=position; vec3 objectNormal=normal;
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <skinning_vertex>
vec3 w=(modelMatrix*vec4(transformed,1.)).xyz-uFrom, q=normalize(mat3(modelMatrix)*objectNormal); float c=cos(uTurn), s=sin(uTurn); w=vec3(w.x*c+w.z*s,w.y,-w.x*s+w.z*c)*uSize; q=vec3(q.x*c+q.z*s,q.y,-q.x*s+q.z*c); vH=w.y/uSize; vec4 e=viewMatrix*vec4(w+uAt,1.); n=normalize(mat3(viewMatrix)*q); p=-e.xyz; gl_Position=projectionMatrix*e; }`;
/** Shadow figures with a glowing rim. glow: colour, alpha: opacity inside. */
export function createDoubles(root, count) {
  const list = Array.from({ length: count }, () => {
    const uniforms = {
        uFrom: { value: new THREE.Vector3() },
        uAt: { value: new THREE.Vector3() },
        uTurn: { value: 0 },
        uSize: { value: 1 },
        uGlow: { value: new THREE.Color() },
        uFill: { value: 0.8 },
        uShow: { value: 0 },
        uTime: U.uTime,
      },
      material = new THREE.ShaderMaterial({
        transparent: true,
        uniforms,
        vertexShader: VERT,
        fragmentShader:
          'varying vec3 n,p; varying float vH; uniform vec3 uGlow; uniform float uFill,uShow,uTime; void main(){ float r=pow(1.-max(dot(normalize(n),normalize(p)),0.),1.7), l=.5+.5*sin(vH*26.-uTime*7.); vec3 c=mix(uGlow*mix(.75,.09,step(.5,uFill)),uGlow*2.3,smoothstep(.12,.75,r)); c+=uGlow*.22*l; gl_FragColor=vec4(c,uShow*mix(uFill,1.,smoothstep(.2,.8,r))); }',
      }),
      twin = mirror(root, material, 5, true);
    return { ...uniforms, twin, on: false };
  });
  return {
    list,
    set(i, { at, turn = 0, size = 1, glow, fill = 0.8, show = 1, from }) {
      const d = list[i];
      d.on = true;
      d.uFrom.value.copy(from);
      d.uAt.value.copy(at);
      d.uTurn.value = turn;
      d.uSize.value = size;
      d.uGlow.value.set(glow);
      d.uFill.value = fill;
      d.uShow.value = show;
      d.twin.show(true);
    },
    off(i) {
      if (!list[i].on) return;
      list[i].on = false;
      list[i].twin.show(false);
    },
  };
}
