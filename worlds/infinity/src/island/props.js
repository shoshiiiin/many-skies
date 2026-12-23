// Things only the story needs: Pim's lanterns in the bamboo and the rings of the race course.
import * as THREE from 'three';
import { Kit, at } from '../kit.js';
import { toon, U } from '../toon.js';
import { SPOT, raceLine } from './steps.js';
import { PLACES_COLORS } from '../palette/places.js';
const EVERY = 44,
  RING_R = 2.7;
export function createProps(scene, solids) {
  const k = new Kit();
  k.rod([0, -0.4, 0], [0, 3, 0], 0.055, PLACES_COLORS.post.wood);
  k.rod([0, 2.95, 0], [0.75, 3.1, 0], 0.04, PLACES_COLORS.post.wood);
  k.rod([0.72, 3.1, 0], [0.72, 2.82, 0], 0.01, PLACES_COLORS.post.cord);
  k.add(new THREE.SphereGeometry(0.27, 22, 16), PLACES_COLORS.lantern.paper, at(0.72, 2.52, 0, 0, [1, 1.15, 1]), 1.9);
  for (const y of [2.82, 2.22]) k.cyl(0.13, 0.13, 0.05, PLACES_COLORS.lantern.cap, at(0.72, y, 0), 0, 20);
  for (let i = -2; i < 3; i++)
    k.add(
      new THREE.TorusGeometry(0.272 - Math.abs(i) * 0.026, 0.008, 5, 30),
      PLACES_COLORS.lantern.rib,
      at(0.72, 2.52 + i * 0.11, 0, 0, 1, Math.PI / 2),
    );
  const post = k.build(),
    wood = toon({ brush: 0.16, key: 'laterne' }),
    halo = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: U.uTime },
      vertexShader:
        'varying vec2 v; void main(){ v=uv*2.-1.; vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.); p.xy+=position.xy; gl_Position=projectionMatrix*p; }',
      fragmentShader:
        'varying vec2 v; uniform float uTime; void main(){ float d=length(v); gl_FragColor=vec4(vec3(1.5,.75,.22),smoothstep(1.,0.,d)*smoothstep(1.,0.,d)*(.36+.05*sin(uTime*5.))); }',
    });
  const lanterns = ['licht1', 'licht2'].map((id, i) => {
    const { x, z } = SPOT[id],
      g = new THREE.Group(),
      m = new THREE.Mesh(post, wood),
      glow = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 5.5), halo);
    m.castShadow = true;
    glow.position.set(0.72, 2.52, 0);
    g.add(m, glow);
    g.position.set(x + 1.6, solids.top(x + 1.6, z + 1.2), z + 1.2);
    g.rotation.y = i * 2.2 + 0.6;
    g.visible = false;
    scene.add(g);
    return g;
  });
  const line = raceLine(),
    spots = [];
  for (let i = EVERY; i < line.length - 20; i += EVERY) {
    const [x, z] = line[i],
      [a, b] = line[i + 2];
    spots.push({ x, z, y: Math.max(solids.top(x, z), 0) + 2, yaw: Math.atan2(a - x, b - z), got: false });
  }
  const gold = new THREE.MeshBasicMaterial({ color: new THREE.Color(PLACES_COLORS.raceRing).multiplyScalar(2) }),
    torus = new THREE.TorusGeometry(RING_R, 0.13, 10, 48),
    rings = spots.map((s) => {
      const m = new THREE.Mesh(torus, gold);
      m.position.set(s.x, s.y, s.z);
      m.rotation.y = s.yaw;
      m.visible = false;
      scene.add(m);
      return m;
    });
  return {
    line,
    lanterns(on) {
      for (const l of lanterns) l.visible = on;
    },
    rings(on) {
      rings.forEach((m, i) => {
        m.visible = on;
        spots[i].got = false;
      });
    },
    /** Ring the hero is currently running through. */
    pass(p) {
      const i = spots.findIndex(
        (s) => !s.got && Math.hypot(s.x - p.x, s.z - p.z) < RING_R + 1.2 && Math.abs(p.y + 1 - s.y) < 4,
      );
      if (i < 0) return null;
      spots[i].got = true;
      rings[i].visible = false;
      return rings[i].position;
    },
  };
}
