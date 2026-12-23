// The things that glow and react: shrines, rifts, updrafts, golden cranes.
import * as THREE from 'three';
import { Kit, at } from '../kit.js';
import { toon, U } from '../toon.js';
import { NOISE_GLSL, makeRandom, damp } from '../noise.js';
import { kitePiece } from '../scene/technique.js';
import { GOLD, SILVER } from '../palette/chapter.js';
import { PLACE, RIFTS, WINDS, ISLES, pillarSpots } from './terrain.js';
import { TREE } from './places.js';
import { PLACES_COLORS } from '../palette/places.js';

const glow = (fragmentShader, uniforms = {}, extra = {}) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { ...U, ...uniforms },
    vertexShader:
      'varying vec2 vU; varying float vD; void main(){ vU=uv; vec4 q=modelViewMatrix*vec4(position,1.); vD=length(q.xyz); gl_Position=projectionMatrix*q; }',
    fragmentShader: `varying vec2 vU; varying float vD; uniform float uTime,uMoon; ${NOISE_GLSL} ${fragmentShader}`,
    ...extra,
  });
export const SHRINES = Object.entries(PLACE).map(([id, p]) => {
  const o = {
    klippe: [-7, -4],
    hafen: [0, 24],
    baum: [16, 31],
    hain: [0, 0],
    gipfel: [0, 0],
    inseln: [0, 0],
    krater: [0, 0],
  }[id];
  return { id, x: p.x + o[0], z: p.z + o[1] };
});

export function createShrines(scene, solids) {
  const k = new Kit(),
    stone = PLACES_COLORS.shrine.stone;
  for (const [w, h, d] of [
    [2.6, 0.4, 0],
    [2, 0.35, 0.4],
    [1.3, 0.5, 0.75],
  ])
    k.cyl(w, w * 1.06, h, stone, at(0, d + h / 2, 0), 0, 8);
  for (const s of [-1, 1]) k.rod([s * 1.15, 1, 0], [s * 1.35, 4.2, 0], 0.2, PLACES_COLORS.shrine.gate, 0.16);
  k.box(3.5, 0.3, 0.6, PLACES_COLORS.shrine.gate, at(0, 4.3, 0));
  k.box(3, 0.22, 0.45, stone, at(0, 3.7, 0));
  const base = new THREE.InstancedMesh(k.build(), toon({ brush: 0.24 }), SHRINES.length);
  base.castShadow = base.receiveShadow = true;
  scene.add(base);
  const coin = new Kit();
  coin.add(new THREE.TorusGeometry(0.85, 0.11, 10, 40), GOLD, at(0, 0, 0), 0.9);
  coin.add(new THREE.CircleGeometry(0.8, 40, Math.PI / 2, Math.PI), GOLD, null, 0.8);
  coin.add(new THREE.CircleGeometry(0.8, 40, -Math.PI / 2, Math.PI), SILVER, null, 0.5);
  const face = toon({ side: THREE.DoubleSide, key: 'muenze', brush: 0.05 });
  return SHRINES.map((s, i) => {
    const y = solids.top(s.x, s.z, 1e9);
    base.setMatrixAt(i, at(s.x, y - 0.1, s.z));
    solids.add({
      x0: s.x - 2.6,
      x1: s.x + 2.6,
      z0: s.z - 2.6,
      z1: s.z + 2.6,
      base: y,
      top: (a, b) => {
        const d = Math.hypot(a - s.x, b - s.z);
        return d < 1.3 ? y + 1.15 : d < 2 ? y + 0.65 : d < 2.6 ? y + 0.3 : -99;
      },
    });
    const disc = coin.mesh(face, false);
    disc.position.set(s.x, y + 2.5, s.z);
    scene.add(disc);
    const uOn = { value: 1 },
      beam = new THREE.Mesh(
        new THREE.CylinderGeometry(1.1, 1.1, 170, 20, 1, true),
        glow(
          'uniform float uOn; void main(){ float s=smoothstep(.4,.8,vn(vec2(vU.x*14.,vU.y*30.-uTime*1.6))); vec3 c=mix(vec3(1.7,1.,.3),vec3(.5,.8,1.8),uMoon); gl_FragColor=vec4(c*(.35+s*.8),uOn*(.24+.4*s)*smoothstep(1.,.35,vU.y)*smoothstep(3.,14.,vD)); }',
          { uOn },
        ),
      );
    beam.position.set(s.x, y + 86, s.z);
    beam.renderOrder = 4;
    scene.add(beam);
    return {
      ...s,
      y,
      disc,
      beam,
      uOn,
      lit: false,
      update(dt) {
        disc.rotation.y += dt * (this.lit ? 1.5 : 0.4);
        uOn.value = damp(uOn.value, this.lit ? 0 : 1, 2, dt);
        beam.visible = uOn.value > 0.02;
      },
    };
  });
}
export function createRifts(scene, ground) {
  const arch = new Kit(),
    r = makeRandom(6);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * 6.283,
      w = 0.8 + r() * 0.9;
    arch.add(
      new THREE.IcosahedronGeometry(1, 0),
      i % 3 ? PLACES_COLORS.rift.rock : PLACES_COLORS.rift.rockAlt,
      at(Math.sin(a) * 4.1, 4.4 + Math.cos(a) * 4.9, (r() - 0.5) * 0.7, r() * 6, [w * 0.7, w, w * 0.7], r()),
    );
  }
  const geo = arch.build(),
    stone = toon({ key: 'riss', brush: 0.3 });
  return RIFTS.map((s) => {
    const y = ground(s.x, s.z),
      g = new THREE.Group(),
      uOpen = { value: 1 },
      frame = new THREE.Mesh(geo, stone);
    frame.castShadow = true;
    const hole = new THREE.Mesh(
      new THREE.CircleGeometry(4.3, 64),
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        transparent: true,
        uniforms: { ...U, uOpen },
        vertexShader:
          'varying vec2 vU; void main(){ vU=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `varying vec2 vU; uniform float uTime,uOpen; ${NOISE_GLSL} void main(){ float d=length(vU), a=atan(vU.y,vU.x); vec2 q=vec2(cos(a+d*5.-uTime*.9),sin(a+d*5.-uTime*.9))*d*3.; float n=fb(q+3.), m=fb(q*2.3-uTime*.2); vec3 c=mix(vec3(.02,.0,.05),vec3(.42,.06,.95),smoothstep(.42,.75,n)); c+=vec3(1.5,.5,2.6)*smoothstep(.62,.75,m)*smoothstep(.1,.9,d); c+=vec3(1.3,.4,2.2)*smoothstep(.82,1.,d); if(d>uOpen) discard; gl_FragColor=vec4(c,1.); }`,
      }),
    );
    hole.position.y = 4.4;
    hole.scale.set(0.92, 1.08, 1);
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(2.4, 2.4, 260, 24, 1, true),
      glow(
        'uniform float uOpen; void main(){ float s=smoothstep(.42,.8,vn(vec2(vU.x*16.,vU.y*40.-uTime*2.4))); gl_FragColor=vec4(mix(vec3(.9,.2,1.8),vec3(1.7,.8,2.6),s),uOpen*(.2+.5*s)*smoothstep(1.,.3,vU.y)*smoothstep(6.,30.,vD)); }',
        { uOpen },
      ),
    );
    beam.position.y = 130;
    beam.renderOrder = 4;
    g.position.set(s.x, y, s.z);
    g.add(frame, hole, beam);
    scene.add(g);
    return {
      ...s,
      y,
      g,
      hole,
      frame,
      beam,
      uOpen,
      open: true,
      sealed: !!s.last,
      update(dt, eye) {
        uOpen.value = damp(uOpen.value, this.open ? (this.sealed ? 0.34 : 1) : 0, 1.6, dt);
        hole.visible = uOpen.value > 0.02;
        beam.visible = this.open && !this.sealed;
        if (Math.hypot(eye.x - s.x, eye.z - s.z) > 30) g.rotation.y = Math.atan2(eye.x - s.x, eye.z - s.z);
      },
    };
  });
}
export function createWinds(scene, ground) {
  return WINDS.map(([x, z, r, top]) => {
    const y = ground(x, z),
      h = top - y,
      m = new THREE.Mesh(
        new THREE.CylinderGeometry(r, r * 0.8, h, 28, 1, true),
        glow(
          'void main(){ float l=vU.x*7.+vU.y*5.; float s=smoothstep(.93,1.,sin(l*6.283+vn(vec2(vU.x*8.,vU.y*4.-uTime))*2.)*.5+.5)*smoothstep(.4,.7,vn(vec2(vU.x*9.,vU.y*9.-uTime*1.4))); gl_FragColor=vec4(mix(vec3(.9,1.1,1.),vec3(.5,.7,1.4),uMoon),s*.75*smoothstep(0.,.06,vU.y)*smoothstep(1.,.75,vU.y)*smoothstep(420.,60.,vD)); }',
        ),
      );
    m.position.set(x, y + h / 2, z);
    m.renderOrder = 4;
    scene.add(m);
    return { x, z, r, top, y, m };
  });
}
/** Where the cranes are found: high and remote spots that are worth visiting. */
export function craneSpots(solids, places) {
  const list = [],
    put = (x, z, up = 1.5, y = null) => list.push([x, (y ?? solids.top(x, z)) + up, z]),
    b = PLACE.baum;
  for (const [x, y, z] of ISLES) put(x, z, 1.6, y);
  TREE.rings.forEach(([h, R], i) => {
    for (const a of i === 2 ? [0.4, 3.4] : [1 + i * 2])
      put(b.x + Math.sin(a) * (R - 3), b.z + Math.cos(a) * (R - 3), 1.6, b.y + h);
  });
  put(b.x + 0.1, b.z, 2, b.y + TREE.top);
  put(PLACE.hafen.x, PLACE.hafen.z, 9);
  places.homes.filter((_, i) => i % 5 === 1).forEach(([x, z]) => put(x, z));
  places.gates.filter((_, i) => i % 7 === 3).forEach((g) => put(g.x, g.z, 8.6, g.y));
  [...pillarSpots]
    .sort((p, q) => q.h - p.h)
    .slice(0, 9)
    .forEach((p) => put(p.x, p.z));
  for (const [x, z] of [
    [50, 742],
    [50, 700],
    [52, 668],
    [-800, -440],
    [-600, -640],
    [-350, -830],
    [720, -640],
    [330, -760],
    [-90, -602],
    [-480, 440],
    [-400, 470],
    [-250, 330],
    [170, 95],
    [640, 690],
    [780, 60],
    [-760, 180],
    [-20, 860],
  ])
    put(x, z, x === 50 && z < 720 ? 14 : 1.6);
  return list;
}
export function createCranes(scene, spots) {
  const m = new THREE.InstancedMesh(
    kitePiece().build(),
    toon({
      side: THREE.DoubleSide,
      key: 'goldkranich',
      brush: 0.03,
      fEnd: 'outgoingLight=diffuseColor.rgb*mix(vec3(3.,1.75,.5),vec3(1.1,1.7,3.),uMoon);',
    }),
    spots.length,
  );
  m.frustumCulled = false;
  for (let i = 0; i < spots.length; i++) m.setColorAt(i, new THREE.Color(PLACES_COLORS.crane.instance));
  scene.add(m);
  const M = new THREE.Matrix4(),
    taken = new Set();
  let time = 0;
  return {
    spots,
    taken,
    near(p, r) {
      return spots.findIndex(
        ([x, y, z], i) => !taken.has(i) && Math.hypot(x - p.x, z - p.z) < r && Math.abs(y - p.y - 0.9) < r + 0.6,
      );
    },
    update(dt) {
      time += dt;
      spots.forEach(([x, y, z], i) => {
        if (taken.has(i)) M.makeScale(0, 0, 0);
        else M.copy(at(x, y + Math.sin(time * 1.8 + i) * 0.22, z, time * 0.9 + i, 1.25, Math.sin(time * 5 + i) * 0.14));
        m.setMatrixAt(i, M);
      });
      m.instanceMatrix.needsUpdate = true;
    },
  };
}
/** Paper kite on the hero's back: invisible when folded, four metres wide while gliding. */
export function createGlider(scene) {
  const k = new Kit(),
    wing = (s) => {
      const t = [0, 0.1, 0.75],
        a = [s * 1.35, 0.32, 0.35],
        b = [s * 2.5, 0.2, -0.5],
        c = [s * 1.2, 0.02, -0.45],
        d = [0, 0, -0.95];
      k.tris([...t, ...a, ...c], PLACES_COLORS.glider.wing);
      k.tris([...a, ...b, ...c], GOLD);
      k.tris([...t, ...c, ...d], PLACES_COLORS.glider.wingPale);
      k.rod(t, a, 0.035, PLACES_COLORS.glider.frame);
      k.rod(a, b, 0.03, PLACES_COLORS.glider.frame);
      k.rod(t, c, 0.025, PLACES_COLORS.glider.frame);
    };
  wing(1);
  wing(-1);
  for (const s of [-1, 1])
    for (let i = 0; i < 6; i++)
      k.tris(
        [
          s * 0.5 - 0.09,
          -0.02,
          -0.7 - i * 0.42,
          s * 0.5 + 0.09,
          -0.02,
          -0.7 - i * 0.42,
          s * 0.5,
          -0.04,
          -1.1 - i * 0.42,
        ],
        i % 2 ? GOLD : PLACES_COLORS.glider.wing,
      );
  const m = k.mesh(
    toon({
      side: THREE.DoubleSide,
      key: 'gleiter',
      brush: 0.05,
      vMain: 'transformed.y+=sin(uTime*7.+position.z*2.)*.1*max(0.,-position.z-.7)+sin(uTime*5.)*.05*abs(position.x);',
      fEnd: 'outgoingLight+=diffuseColor.rgb*.25;',
    }),
  );
  m.visible = false;
  m.frustumCulled = false;
  scene.add(m);
  let open = 0;
  return {
    m,
    update(dt, S) {
      open = damp(open, S.glide ? 1 : 0, 13, dt);
      m.visible = open > 0.03;
      if (!m.visible) return;
      const f = S.tilt ?? 0,
        y = 1.15 * Math.cos(f) + 0.35,
        z = 1.25 * Math.sin(f);
      m.position.set(S.pos.x + Math.sin(S.yaw) * z, S.pos.y + y, S.pos.z + Math.cos(S.yaw) * z);
      m.rotation.set(0.12, S.yaw, S.bank ?? 0, 'YXZ');
      m.scale.set(open, open, 0.4 + 0.6 * open);
    },
  };
}
