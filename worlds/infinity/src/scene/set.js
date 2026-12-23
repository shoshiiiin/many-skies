// The scene's stage: evening sky, two roofs with individual tiles, row of houses, lanterns; behind them the game's town.
import * as THREE from 'three';
import { Kit, at } from '../kit.js';
import { toon, U } from '../toon.js';
import { makeRandom, lerp, NOISE_GLSL } from '../noise.js';
import { landMap, createLand } from '../land.js';
import { createSolids, createTown } from '../town.js';
import { createTrees } from '../nature.js';
import { SCENE } from '../palette/scene.js';
export const STAGE = new THREE.Vector3(6, 11.2, 66);
/** Ridge lines: height of the walkable surface in stage coordinates. */
export const ROOFS = [
  { x0: -44, x1: -5.2, y: 0, span: 10.5 },
  { x0: 3.6, x1: 46, y: -1.7, span: 11.5 },
];
export const ridge = (x) => (x < -1 ? ROOFS[0].y : ROOFS[1].y);
const WOOD = SCENE.wood.beam,
  DARK = SCENE.wood.dark,
  RISE = 3.1;
export function eveningSky(scene) {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(900, 48, 28),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { ...U },
      vertexShader:
        'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
      fragmentShader: `varying vec3 vD; uniform vec3 uSun; uniform float uTime,uMoon,uEclipse; ${NOISE_GLSL}
    float clouds(vec2 q){ return fb(q*vec2(1.,1.15)+vec2(vn(q*2.6)*.28,0.))*.8+vn(q*vec2(5.,6.5))*.2; }
    vec3 L(float r,float g,float b){ return pow(vec3(r,g,b),vec3(2.2)); }
    void main(){ vec3 d=normalize(vD); float s=max(dot(d,uSun),0.), side=dot(normalize(d.xz),normalize(uSun.xz))*.5+.5, y=d.y; vec3 low=mix(L(.52,.36,.56),L(1.,.66,.36),smoothstep(.35,1.,side)), mid=mix(L(.34,.27,.5),L(.93,.42,.36),smoothstep(.3,1.,side)), top=L(.13,.14,.34);
      vec3 c=mix(low,mid,smoothstep(.0,.16,y)); c=mix(c,L(.42,.27,.5),smoothstep(.1,.36,y)); c=mix(c,top,smoothstep(.28,.8,y)); c+=vec3(1.,.5,.18)*(pow(s,9.)*.35+pow(s,60.)*.5);
      float az=atan(d.x,-d.z); float n=clouds(vec2(az*2.6+uTime*.0016,y*11.)); float seam=smoothstep(2.5,3.14159,abs(az))*.5; if(seam>0.) n=mix(n,clouds(vec2((az-sign(az)*6.28318)*2.6+uTime*.0016,y*11.)),seam); float b=smoothstep(.02,.1,y)*smoothstep(.62,.3,y); float body=smoothstep(.505,.525,n)*b, deep=smoothstep(.565,.585,n)*b, rim=smoothstep(.505,.515,n)*(1.-smoothstep(.53,.55,n))*b;
      vec3 cl=mix(L(.6,.34,.5),L(1.,.55,.4),side*side); c=mix(c,cl,body*.8); c=mix(c,mix(L(.36,.25,.45),L(.74,.34,.4),side*side),deep*.75); c+=vec3(1.,.62,.3)*rim*side*side*.5;
      // moon side: the same clouds in silver, stars, and the sun disc turns over like a coin
      vec3 night=mix(mix(L(.27,.34,.6),L(.5,.62,.9),smoothstep(.4,1.,side)),L(.13,.18,.44),smoothstep(0.,.2,y)); night=mix(night,L(.035,.05,.17),smoothstep(.15,.75,y)); night+=vec3(.3,.45,.9)*(pow(s,10.)*.3+pow(s,70.)*.45);
      vec2 sg=vec2(az*150.,asin(clamp(y,-1.,1.))*150.), si=floor(sg); float hs=h12(si); vec2 so=fract(sg)-.5-(vec2(h12(si+3.),h12(si+9.))-.5)*.6; night+=vec3(.9,.95,1.2)*step(.955,hs)*smoothstep(.16*hs,.0,length(so))*(.6+.4*sin(uTime*2.+hs*90.))*smoothstep(.04,.2,y);
      night=mix(night,mix(L(.2,.25,.5),L(.5,.6,.86),side*side),body*.72); night=mix(night,L(.13,.16,.38),deep*.7); night+=vec3(.6,.75,1.1)*rim*side*side*.6; c=mix(c,night,smoothstep(.25,.75,uMoon));
      vec3 rx=normalize(cross(vec3(0.,1.,0.),uSun)), ry=cross(uSun,rx); float turn=max(abs(cos(uMoon*3.14159)),.05), R=mix(.0475,.082,uMoon); vec2 q2=vec2(dot(d,rx)/turn,dot(d,ry))/R; float r2=length(q2), disc=smoothstep(1.,.965,r2)*step(0.,dot(d,uSun));
      float cr=smoothstep(.5,.62,vn(q2*2.1+4.))*.22+smoothstep(.55,.62,vn(q2*4.3+11.))*.16; vec3 moon=vec3(1.75,1.9,2.25)*(1.-cr)*mix(.72,1.,smoothstep(-.9,.5,dot(q2,vec2(-.55,.6)))); c=mix(c,mix(vec3(5.2,3.5,1.9),moon,step(.5,uMoon)),disc);
      float corona=exp(-max(r2-1.,0.)*2.2)*(.7+.5*vn(vec2(atan(q2.y,q2.x)*3.,uTime*.4)))*step(.965,r2); vec3 dark=c*vec3(.16,.1,.2)+vec3(2.6,.5,.35)*corona; dark=mix(dark,vec3(.004,.002,.008),disc); c=mix(c,dark,uEclipse); gl_FragColor=vec4(c,1.); }`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = -10;
  scene.add(m);
  return m;
}
/** A roof: smooth base, half-round tiles on top, ridge beam, eave caps. */
function buildRoof(group, k, r, { x0, x1, y, span }, tint) {
  const H = span / 2,
    L = x1 - x0,
    slope = (u) => -0.62 - RISE * (1 - Math.pow(1 - u, 1.45)),
    lift = (x) => 0.75 * Math.pow(Math.abs((x - (x0 + x1) / 2) / (L / 2)), 9),
    P = (x, s, u, d = 0) => [x, y + slope(u) + lift(x) * (0.25 + 0.75 * u) + d, s * (0.25 + u * H)],
    under = [],
    bottom = [],
    quad = (o, a, b, c, d) => o.push(...a, ...b, ...c, ...a, ...c, ...d),
    NX = 26,
    NU = 8;
  for (const s of [-1, 1])
    for (let i = 0; i < NX; i++)
      for (let j = 0; j < NU; j++) {
        const a = lerp(x0, x1, i / NX),
          b = lerp(x0, x1, (i + 1) / NX),
          u = j / NU,
          w = (j + 1) / NU;
        const top = [P(a, s, u), P(a, s, w), P(b, s, w), P(b, s, u)],
          low = [P(a, s, u, -0.24), P(a, s, w, -0.24), P(b, s, w, -0.24), P(b, s, u, -0.24)];
        if (s > 0) {
          quad(under, ...top);
          quad(bottom, low[0], low[3], low[2], low[1]);
        } else {
          quad(under, top[0], top[3], top[2], top[1]);
          quad(bottom, ...low);
        }
      }
  k.tris(under, SCENE.roof.underside);
  k.tris(bottom, SCENE.roof.bottom);
  const GAP = 0.36,
    ROW = 0.52,
    nx = Math.floor(L / GAP),
    rows = Math.ceil((H * 1.18) / ROW),
    tile = new THREE.CylinderGeometry(0.125, 0.15, ROW * 1.16, 9, 1, false, 0, Math.PI)
      .rotateZ(0)
      .rotateY(-Math.PI / 2),
    count = nx * rows * 2;
  tile.setAttribute(
    'color',
    new THREE.BufferAttribute(new Float32Array(tile.attributes.position.count * 3).fill(1), 3),
  );
  const im = new THREE.InstancedMesh(tile, tint, count),
    M = new THREE.Matrix4(),
    X = new THREE.Vector3(),
    Y = new THREE.Vector3(),
    Z = new THREE.Vector3(),
    a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    col = new THREE.Color();
  let n = 0;
  for (const s of [-1, 1])
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < rows; j++) {
        const x = x0 + (i + 0.5) * GAP;
        a.set(...P(x, s, j / rows));
        b.set(...P(x, s, (j + 1) / rows));
        Y.copy(a).sub(b).normalize();
        X.set(s, 0, 0);
        Z.crossVectors(X, Y).normalize();
        X.crossVectors(Y, Z);
        if (Z.y < 0) {
          Z.negate();
          X.negate();
        }
        M.makeBasis(X, Y, Z);
        M.setPosition(a.lerp(b, 0.5).addScaledVector(Z, 0.015 + r() * 0.012));
        im.setMatrixAt(n, M);
        const q = r();
        col
          .set(q < 0.07 ? SCENE.roof.tileWorn : q < 0.5 ? SCENE.roof.tileLight : SCENE.roof.tileDark)
          .multiplyScalar(0.9 + r() * 0.22);
        im.setColorAt(n++, col);
      }
  im.castShadow = im.receiveShadow = true;
  im.frustumCulled = false;
  group.add(im);
  for (const s of [-1, 1])
    for (let i = 0; i < nx; i++) {
      const p = P(x0 + (i + 0.5) * GAP, s, 1, 0.03);
      k.add(
        new THREE.CylinderGeometry(0.15, 0.15, 0.06, 14).rotateX(Math.PI / 2),
        SCENE.roof.endCap,
        at(p[0], p[1], p[2] + s * 0.05),
      );
      k.add(
        new THREE.CylinderGeometry(0.055, 0.055, 0.075, 10).rotateX(Math.PI / 2),
        SCENE.roof.endCapCentre,
        at(p[0], p[1], p[2] + s * 0.055),
      );
    }
  const N = Math.round(L / 1.1);
  for (let i = 0; i < N; i++) {
    const x = lerp(x0, x1, (i + 0.5) / N),
      l = lift(x) * 0.25,
      w = L / N;
    k.box(w, 0.2, 0.62, SCENE.roof.ridgeDark, at(x, y - 0.62 + l, 0));
    k.box(w * 0.985, 0.17, 0.5, SCENE.roof.ridge, at(x, y - 0.44 + l, 0));
    k.box(w, 0.13, 0.42, SCENE.roof.ridgeDark, at(x, y - 0.3 + l, 0));
    k.add(
      new THREE.CylinderGeometry(0.19, 0.19, w * 0.985, 18).rotateZ(Math.PI / 2),
      SCENE.roof.ridgeRound,
      at(x, y - 0.21 + l, 0),
    );
    k.add(
      new THREE.CylinderGeometry(0.215, 0.215, 0.09, 18).rotateZ(Math.PI / 2),
      SCENE.roof.ridgeJoint,
      at(x - w * 0.49, y - 0.21 + l, 0),
    );
  }
  for (const e of [x0, x1]) {
    const q = Math.sign(e - (x0 + x1) / 2),
      l = lift(e) * 0.25;
    for (let i = 0; i < 7; i++) {
      const t = i / 6;
      k.add(
        new THREE.SphereGeometry(0.2 - t * 0.115, 12, 8),
        i === 6 ? SCENE.roof.finialTip : SCENE.roof.ridge,
        at(e + q * (0.12 + Math.sin(t * 2.1) * 0.42), y - 0.3 + l + t * 1.0, 0),
      );
    }
    for (const s of [-1, 1])
      for (let j = 0; j < 8; j++) k.rod(P(e, s, j / 8, -0.12), P(e, s, (j + 1) / 8, -0.12), 0.13, SCENE.roof.edge);
  }
}
function facade(k, r, { x0, x1, y, span }, lamps) {
  const L = x1 - x0,
    mid = (x0 + x1) / 2,
    top = y - RISE - 0.9,
    low = -12,
    d = span - 3;
  k.box(L - 2.2, top - low, d, SCENE.house.wall, at(mid, (top + low) / 2, 0));
  const bays = Math.round(L / 3.1);
  for (const s of [-1, 1]) {
    const z = s * d * 0.5;
    for (let f = 0; f < 3; f++) {
      const fy = top - 1.9 - f * 3.2;
      k.box(L - 2, 0.24, 0.26, WOOD, at(mid, fy + 1.65, z));
      for (let i = 0; i <= bays; i++) k.box(0.22, 3.2, 0.24, WOOD, at(lerp(x0 + 1.2, x1 - 1.2, i / bays), fy + 0.1, z));
      for (let i = 0; i < bays; i++) {
        const x = lerp(x0 + 1.2, x1 - 1.2, (i + 0.5) / bays),
          lit = r() < 0.55;
        k.box(2.1, 1.7, 0.1, DARK, at(x, fy + 0.35, z + s * 0.04));
        k.box(
          1.9,
          1.5,
          0.08,
          lit ? SCENE.house.windowLit : SCENE.house.windowDark,
          at(x, fy + 0.35, z + s * 0.1),
          lit ? 2.1 : 0.05,
        );
        for (let q = -2; q <= 2; q++) k.box(0.05, 1.5, 0.05, DARK, at(x + q * 0.38, fy + 0.35, z + s * 0.16));
        for (const q of [-0.35, 0.25]) k.box(1.9, 0.05, 0.05, DARK, at(x, fy + 0.35 + q, z + s * 0.16));
        if (r() < 0.4) {
          k.box(2.3, 0.1, 0.7, WOOD, at(x, fy - 0.6, z + s * 0.4));
          k.box(2.3, 0.07, 0.07, SCENE.house.balconyRail, at(x, fy - 0.05, z + s * 0.72));
        }
      }
    }
    for (let i = 0; i < 5; i++) {
      const x = lerp(x0 + 2.5, x1 - 2.5, i / 4),
        ly = top - 0.55;
      lamps.push([x, ly, z + s * 1.1]);
      k.rod([x, ly + 0.75, z + s * 1.1], [x, ly + 0.4, z + s * 1.1], 0.02, DARK);
      k.add(
        new THREE.SphereGeometry(0.3, 18, 12),
        i % 2 ? SCENE.lantern.paperLight : SCENE.lantern.paperDeep,
        at(x, ly, z + s * 1.1, 0, [1, 1.28, 1]),
        1.9,
      );
      for (const q of [-0.38, 0.38]) k.cyl(0.15, 0.15, 0.07, DARK, at(x, ly + q, z + s * 1.1));
    }
  }
}
function dressRoofs(k, flags, r) {
  // Water tank, chimney, masts with pennants and windsocks
  const tank = (x, y, z, s) => {
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        k.rod([x + a * s, y - 2.4, z + b * s], [x + a * s * 0.8, y, z + b * s * 0.8], 0.08, WOOD);
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * 6.283;
      k.box(
        s * 0.33,
        s * 1.8,
        0.07,
        i % 2 ? SCENE.tank.plankLight : SCENE.tank.plankDark,
        at(x + Math.sin(a) * s, y + s * 0.9, z + Math.cos(a) * s, a),
      );
    }
    for (const q of [0.3, 1.45])
      k.add(new THREE.TorusGeometry(s * 1.05, 0.045, 6, 28), DARK, at(x, y + s * q, z, 0, 1, Math.PI / 2));
    k.add(new THREE.ConeGeometry(s * 1.35, s * 0.75, 20), SCENE.roof.ridge, at(x, y + s * 2.15, z));
  };
  tank(-40.5, -1.4, -3.4, 1.1);
  tank(31, -2.6, -3.6, 1.25);
  const mast = (x, y, z, h) => {
      k.rod([x, y - 3, z], [x, y + h, z], 0.07, DARK, 0.045);
      return [x, y + h, z];
    },
    A = mast(-15, -1, -3.6, 5.2),
    B = mast(25.5, -2.4, -4, 6.4),
    C = mast(39, -2.4, -3.6, 5.6),
    D = mast(-39, -1, -3.4, 5),
    tone = SCENE.pennants;
  for (const [a, b] of [
    [D, A],
    [A, B],
    [B, C],
  ]) {
    const n = Math.round(Math.abs(b[0] - a[0]) / 0.85),
      p = (t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - Math.sin(Math.PI * t) * 1.7, lerp(a[2], b[2], t)];
    for (let i = 0; i < n; i++) {
      const u = p(i / n),
        v = p((i + 1) / n);
      k.rod(u, v, 0.014, DARK);
      const c = [(u[0] + v[0]) / 2, u[1], u[2]];
      flags.tris([c[0] - 0.2, c[1], c[2], c[0] + 0.2, c[1], c[2], c[0], c[1] - 0.52, c[2]], tone[(i * 3) % 5]);
    }
  }
}
export function createStage(scene) {
  const backdrop = new THREE.Group();
  scene.add(backdrop);
  const map = landMap(),
    land = createLand(backdrop, map),
    solids = createSolids(),
    town = createTown(backdrop, solids);
  createTrees(backdrop, solids, (x, z) => z < 45 || z > 92);
  land.water.material.uniforms.uSky.value.set(SCENE.sky.water);
  backdrop.traverse((o) => {
    if (o.isMesh) o.castShadow = false;
  });
  const group = new THREE.Group();
  group.position.copy(STAGE);
  scene.add(group);
  const r = makeRandom(41),
    k = new Kit(),
    flags = new Kit(),
    lamps = [],
    tiles = toon({ key: 'ziegel', brush: 0.2 });
  for (const f of ROOFS) {
    buildRoof(group, k, r, f, tiles);
    facade(k, r, f, lamps);
  }
  dressRoofs(k, flags, r);
  k.box(130, 0.4, 40, SCENE.house.ground, at(0, -11.6, 0));
  group.add(k.mesh(toon({ brush: 0.14 })));
  group.add(
    flags.mesh(
      toon({
        side: THREE.DoubleSide,
        key: 'wimpel',
        vMain: 'transformed.z+=sin(uTime*5.+position.x*2.1+position.y*4.)*.13*(uWind+.3);',
      }),
    ),
  );
  const sky = eveningSky(scene);
  return {
    group,
    sky,
    lamps,
    solids,
    town,
    land,
    update(dt) {
      town.update(dt);
    },
  };
}
