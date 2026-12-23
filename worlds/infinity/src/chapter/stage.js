// The play area: wind town and the two stage roofs, sun ropes, path of light, light beam and the sky disc.
import * as THREE from 'three';
import { Kit, at } from '../kit.js';
import { toon, U } from '../toon.js';
import { NOISE_GLSL, lerp, clamp } from '../noise.js';
import { terrain } from '../land.js';
import { createStage, STAGE, ROOFS } from '../scene/set.js';
import { GOLD, SILVER } from '../palette/chapter.js';
import { STAGE as STAGE_COLORS } from '../palette/stage.js';
const WOOD = STAGE_COLORS.arena.wood,
  STONE = STAGE_COLORS.arena.stone,
  PLATE = 2.4;
/** Story locations in world coordinates. */
export const PLACE = {
  start: [-34, 11.2, 66],
  gap: [-1, 11.2, 66],
  first: [25, 9.5, 66],
  seal1: [-24, 0, 5],
  path: [6, 5, -38],
  seal2: [71, 23.4, -41],
  wisp: [58, 10, -78],
  home: [-34, 10, -78.5],
  gate: [15, 15, -115.5],
  arena: [0, 92, -135],
};
export const ARENA_R = 23;
export const PLATES = [
  [13, 7, -37],
  [21, 9.3, -41],
  [29.5, 11.7, -36],
  [38, 14.1, -40.5],
  [46.5, 16.4, -36],
  [55, 18.8, -40.5],
  [63, 21.2, -36.5],
];
function addRoofSolids(solids) {
  for (const f of ROOFS) {
    const H = f.span / 2,
      L = f.x1 - f.x0,
      mid = (f.x0 + f.x1) / 2,
      top = (x, z) => {
        const u = Math.max(0, Math.abs(z - STAGE.z) - 0.25) / H,
          l = 0.75 * Math.abs((x - STAGE.x - mid) / (L / 2)) ** 9;
        return (
          STAGE.y + f.y + (u === 0 ? l * 0.25 : -0.5 - 3.1 * (1 - Math.max(0, 1 - u) ** 1.45) + l * (0.25 + 0.75 * u))
        );
      };
    solids.add({ x0: STAGE.x + f.x0, x1: STAGE.x + f.x1, z0: STAGE.z - H - 0.2, z1: STAGE.z + H + 0.2, base: 0, top });
  }
  for (const [x, z, s] of [
    [-40.5, -3.4, 1.1],
    [31, -3.6, 1.25],
  ])
    solids.add({
      x0: x + STAGE.x - s,
      x1: x + STAGE.x + s,
      z0: z + STAGE.z - s,
      z1: z + STAGE.z + s,
      base: 0,
      top: () => STAGE.y + (x < 0 ? -1.4 : -2.6) + s * 2.3,
    });
}
/** Two layers of light rising up to the sun. uCut: 0 intact, 1 released. */
function createRope(group, from) {
  const uCut = { value: 0 },
    a = new THREE.Vector3(...from).add(new THREE.Vector3(0, 1.6, 0)),
    dir = new THREE.Vector3(0.36, 0.25, -0.9).normalize(),
    pts = Array.from({ length: 24 }, (_, i) => {
      const t = i / 23;
      return a
        .clone()
        .addScaledVector(dir, t * t * 640 + t * 40)
        .add(new THREE.Vector3(0, -Math.sin(Math.PI * Math.sqrt(t)) * 5 * t, 0));
    }),
    curve = new THREE.CatmullRomCurve3(pts);
  const m = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 160, 0.16, 8),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { ...U, uCut },
      vertexShader:
        'varying vec2 vU; varying float vZ; uniform float uCut; void main(){ vU=uv; vec3 p=position+normal*sin(uv.x*220.)*.1*(1.-uCut); vec4 q=modelViewMatrix*vec4(p,1.); vZ=-q.z; p+=normal*clamp(-q.z*.0035,0.,1.6); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }',
      fragmentShader: `varying vec2 vU; varying float vZ; uniform float uTime,uMoon,uCut; ${NOISE_GLSL} void main(){ if(vU.x<uCut) discard; float t=abs(fract(vU.y*2.+vU.x*150.)-.5)*2.; float run=smoothstep(.6,1.,sin(vU.x*70.-uTime*5.)*.5+.5); vec3 c=mix(vec3(1.5,.75,.2),vec3(2.6,1.9,.8),smoothstep(.45,.6,t)); gl_FragColor=vec4(c*(.75+run*1.2),(.5+.5*t)*mix(1.,.45,uMoon)*smoothstep(1.,.75,vU.x)); }`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 4;
  group.add(m);
  return { uCut, from: a };
}
function anchorStone(k, [x, y, z]) {
  for (const [w, h, d] of [
    [2.6, 0.35, 0],
    [2, 0.35, 0.35],
    [1.4, 0.4, 0.7],
  ])
    k.cyl(w * 0.5, w * 0.54, h, STONE, at(x, y + d + h / 2, z), 0, 8);
  k.add(new THREE.TorusGeometry(0.46, 0.11, 10, 28), GOLD, at(x, y + 1.6, z, 0.4), 0.9);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.283;
    k.box(
      0.16,
      0.6,
      0.16,
      i % 2 ? STAGE_COLORS.arena.post : WOOD,
      at(x + Math.sin(a) * 1.9, y + 0.3, z + Math.cos(a) * 1.9, a),
    );
  }
}
/** Disc with symbol: sun with rays or crescent moon. Solid only on its own side, otherwise a phantom. */
function plateMesh(kind, radius) {
  const uOn = { value: 1 },
    sun = kind === 'sonne',
    k = new Kit(),
    main = sun ? GOLD : SILVER;
  k.cyl(
    radius,
    radius * 0.86,
    0.34,
    sun ? STAGE_COLORS.seal.sunBase : STAGE_COLORS.seal.moonBase,
    at(0, -0.17, 0),
    0.1,
    40,
  );
  k.add(new THREE.TorusGeometry(radius * 0.97, 0.09, 8, 48), main, at(0, 0, 0, 0, 1, Math.PI / 2), 0.9);
  if (sun) {
    k.cyl(radius * 0.36, radius * 0.36, 0.04, main, at(0, 0.02, 0), 0.9, 32);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 6.283;
      k.add(
        new THREE.ConeGeometry(radius * 0.085, radius * 0.34, 3),
        main,
        at(Math.sin(a) * radius * 0.62, 0.02, Math.cos(a) * radius * 0.62, a, [1, 1, 0.12], Math.PI / 2),
        0.9,
      );
    }
  } else {
    const s = new THREE.Shape();
    s.absarc(0, 0, radius * 0.6, 0.6, Math.PI * 2 - 0.6, false);
    s.absarc(radius * 0.3, 0, radius * 0.45, Math.PI * 2 - 0.95, 0.95, true);
    k.add(new THREE.ShapeGeometry(s, 24), main, at(0, 0.03, 0, 0, 1, -Math.PI / 2), 0.9);
  }
  const m = k.mesh(
    toon({
      key: `platte-${kind}`,
      brush: 0.12,
      side: THREE.DoubleSide,
      uniforms: { uOn },
      fDecl: 'uniform float uOn;',
      fColor: 'if(uOn<.99&&h12(floor(gl_FragCoord.xy*.5))>.34+uOn*.9) discard;',
      fEnd: `outgoingLight+=diffuseColor.rgb*uOn*.35;`,
    }),
  );
  return { m, uOn };
}
function createPlates(group, solids, side) {
  return PLATES.map(([x, y, z], i) => {
    const kind = i % 2 ? 'mond' : 'sonne',
      { m, uOn } = plateMesh(kind, PLATE);
    m.position.set(x, y, z);
    group.add(m);
    solids.add({
      x0: x - PLATE,
      x1: x + PLATE,
      z0: z - PLATE,
      z1: z + PLATE,
      pass: true,
      base: 0,
      top: (px, pz) => (side() === kind && Math.hypot(px - x, pz - z) < PLATE ? y : -99),
    });
    return { m, uOn, kind, y, seed: i };
  });
}
function createIsland(group, solids) {
  const [x, y, z] = PLACE.seal2,
    k = new Kit(),
    r = 5.6;
  k.cyl(r, r * 0.9, 0.8, STAGE_COLORS.isle.grass, at(x, y - 0.4, z), 0, 30);
  k.add(new THREE.ConeGeometry(r * 0.94, 7, 11), STAGE_COLORS.isle.rock, at(x, y - 4.2, z, 0, 1, Math.PI));
  for (let i = 0; i < 9; i++) {
    const a = i * 0.7 + 0.3;
    k.box(
      0.5,
      0.35 + (i % 3) * 0.2,
      0.5,
      STONE,
      at(x + Math.sin(a) * r * 0.84, y + 0.1, z + Math.cos(a) * r * 0.84, a),
    );
  }
  anchorStone(k, PLACE.seal2);
  group.add(k.mesh(toon({ brush: 0.25 })));
  solids.add({
    x0: x - r,
    x1: x + r,
    z0: z - r,
    z1: z + r,
    pass: true,
    base: 0,
    top: (px, pz) => (Math.hypot(px - x, pz - z) < r ? y : -99),
  });
}
/** Sky disc: yin and yang as a floor. half(x,z) says which half you are standing on. */
export const half = (x, z) => {
  const dx = (x - PLACE.arena[0]) / ARENA_R,
    dz = (z - PLACE.arena[2]) / ARENA_R,
    up = Math.hypot(dx, dz + 0.5),
    low = Math.hypot(dx, dz - 0.5);
  if (up < 0.155) return 'mond';
  if (low < 0.155) return 'sonne';
  if (up < 0.5) return 'sonne';
  if (low < 0.5) return 'mond';
  return dx > 0 ? 'sonne' : 'mond';
};
function createArena(group, solids) {
  const [x, y, z] = PLACE.arena,
    uHeat = { value: 0 },
    g = new THREE.Group();
  g.position.set(x, y, z);
  group.add(g);
  const disc = new THREE.CircleGeometry(ARENA_R, 96).rotateX(-Math.PI / 2);
  disc.setAttribute('emit', new THREE.BufferAttribute(new Float32Array(disc.attributes.position.count), 1));
  const floor = new THREE.Mesh(
    disc,
    toon({
      vertexColors: false,
      key: 'scheibe',
      brush: 0.1,
      uniforms: { uHeat },
      vDecl: 'varying vec2 vF;',
      vMain: `vF=position.xz/${ARENA_R.toFixed(1)};`,
      fDecl:
        'varying vec2 vF; uniform float uHeat; float ed(float d){ return clamp(d/max(fwidth(d),1e-5)+.5,0.,1.); } float g_;',
      fColor: `{ float up=length(vF+vec2(0.,.5)), low=length(vF-vec2(0.,.5)); float s=step(0.,vF.x); s=mix(s,1.,ed(.5-up)); s=mix(s,0.,ed(.5-low)); s=mix(s,0.,ed(.155-up)); s=mix(s,1.,ed(.155-low)); g_=s; float r=length(vF), a=atan(vF.y,vF.x); vec3 c=mix(vec3(.075,.1,.27),vec3(.62,.25,.055),s); float wave=smoothstep(.02,.0,abs(fract(r*9.+(s-.5)*.5)-.5)-.44)*.0; float tile=min(abs(fract(a*3.8197)-.5),abs(fract(r*7.)-.5)*2.); c*=.7+.3*ed(tile-.03); c*=.86+.28*h12(vec2(floor(a*3.8197),floor(r*7.))); float ray=ed(.035-abs(fract(a*1.9099)-.5))*ed(r-.86)*ed(.95-r); c=mix(c,mix(vec3(.75,.85,1.),vec3(1.,.8,.4),s),max(ray,ed(.006-abs(r-.97)))); c+=wave; diffuseColor.rgb=c; }`,
      fEnd: 'outgoingLight+=diffuseColor.rgb*.12; { float hot=mix(g_,1.-g_,step(.5,uMoon))*uHeat; float fl=vn(vWp.xz*1.3+vec2(uTime*1.7,-uTime*2.3)); outgoingLight+=mix(vec3(2.2,.6,.12),vec3(.35,.8,2.2),step(.5,uMoon))*hot*(.18+.9*smoothstep(.55,.8,fl)); }',
    }),
  );
  floor.receiveShadow = true;
  g.add(floor);
  const k = new Kit();
  k.cyl(ARENA_R * 1.01, ARENA_R * 0.9, 1.1, STAGE_COLORS.arena.floorRim, at(0, -0.58, 0), 0, 96);
  k.add(new THREE.ConeGeometry(ARENA_R * 0.9, 9, 48), STAGE_COLORS.arena.floorRock, at(0, -5.6, 0, 0, 1, Math.PI));
  k.add(new THREE.TorusGeometry(ARENA_R, 0.26, 10, 128), GOLD, at(0, 0.02, 0, 0, 1, Math.PI / 2), 0.35);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * 6.283,
      px = Math.sin(a) * (ARENA_R + 0.9),
      pz = Math.cos(a) * (ARENA_R + 0.9),
      sun = i % 2 === 0;
    k.cyl(0.22, 0.32, 2.6, WOOD, at(px, 0.6, pz));
    k.add(new THREE.SphereGeometry(0.42, 16, 12), sun ? GOLD : SILVER, at(px, 2.3, pz), 1.6);
  }
  g.add(k.mesh(toon({ brush: 0.16 })));
  g.visible = false;
  solids.add({
    x0: x - ARENA_R,
    x1: x + ARENA_R,
    z0: z - ARENA_R,
    z1: z + ARENA_R,
    pass: true,
    base: 0,
    top: (px, pz) => (g.visible && Math.hypot(px - x, pz - z) < ARENA_R ? y : -99),
  });
  return { group: g, uHeat };
}
function createBeam(group) {
  const uOn = { value: 0 },
    [x, y, z] = PLACE.gate,
    m = new THREE.Mesh(
      new THREE.CylinderGeometry(1.9, 1.9, 90, 40, 1, true),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: { ...U, uOn },
        vertexShader:
          'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `varying vec2 vU; uniform float uTime,uOn; ${NOISE_GLSL} void main(){ float s=smoothstep(.45,.75,vn(vec2(vU.x*22.,vU.y*26.-uTime*3.))); vec3 c=mix(vec3(1.4,.8,.25),vec3(.5,.8,1.5),step(.5,fract(vU.x*4.+vU.y*5.-uTime*.4))); gl_FragColor=vec4(c*(.3+s),(.25+.6*s)*uOn*smoothstep(1.,.7,vU.y)); }`,
      }),
    );
  m.position.set(x, y + 45, z);
  m.visible = false;
  m.renderOrder = 4;
  group.add(m);
  return { m, uOn };
}
export function createWorld(scene, state) {
  const stage = createStage(scene),
    { solids } = stage,
    group = new THREE.Group();
  scene.add(group);
  addRoofSolids(solids);
  const k = new Kit();
  PLACE.seal1[1] = terrain(PLACE.seal1[0], PLACE.seal1[2]);
  anchorStone(k, PLACE.seal1);
  {
    const [x, y, z] = PLACE.home;
    anchorStone(k, PLACE.home);
    k.rod([x - 2.6, y, z - 1.4], [x - 2.6, y + 3.4, z - 1.4], 0.1, WOOD);
    k.rod([x - 2.6, y + 3.3, z - 1.4], [x - 1.6, y + 3.3, z - 1.4], 0.07, WOOD);
  }
  group.add(k.mesh(toon({ brush: 0.2 })));
  const uLamp = { value: 0 },
    lamp = new Kit();
  lamp.add(
    new THREE.SphereGeometry(0.42, 20, 14),
    STAGE_COLORS.arena.lamp,
    at(PLACE.home[0] - 1.6, PLACE.home[1] + 2.7, PLACE.home[2] - 1.4, 0, [0.75, 1, 0.75]),
    1,
  );
  group.add(
    lamp.mesh(
      toon({
        key: 'heimlampe',
        uniforms: { uLamp },
        fDecl: 'uniform float uLamp;',
        fEnd: 'outgoingLight=mix(vec3(.06,.06,.1),outgoingLight*1.6,uLamp);',
      }),
    ),
  );
  createIsland(group, solids);
  const plates = createPlates(group, solids, () => state.side),
    ropes = [PLACE.seal1, PLACE.seal2, PLACE.home].map((p) => createRope(group, p)),
    arena = createArena(group, solids),
    beam = createBeam(group);
  let time = 0;
  return {
    stage,
    solids,
    group,
    plates,
    ropes,
    arena,
    beam,
    uLamp,
    cut: [0, 0, 0],
    ground: (x, z, y) => solids.top(x, z, y),
    update(dt) {
      time += dt;
      stage.update(dt);
      plates.forEach((p) => {
        p.uOn.value = lerp(p.uOn.value, p.kind === state.side ? 1 : 0, 1 - Math.exp(-14 * dt));
        p.m.rotation.y = time * 0.12 * (p.seed % 2 ? 1 : -1);
      });
      ropes.forEach((r, i) => {
        r.uCut.value = clamp(r.uCut.value + (this.cut[i] ? dt * 0.42 : 0));
      });
      beam.uOn.value = lerp(beam.uOn.value, beam.m.visible ? 1 : 0, 1 - Math.exp(-2 * dt));
    },
  };
}
