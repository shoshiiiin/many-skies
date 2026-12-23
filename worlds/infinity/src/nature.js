// Maples and pines made of leaf cards, waving grass around the hero, clouds, kites, sky.
import * as THREE from 'three';
import { Kit, at } from './kit.js';
import { makeRandom, smooth, lerp } from './noise.js';
import { terrain, paved, trail, riverZ, MAP_GLSL } from './land.js';
import { toon, U } from './toon.js';
import { NATURE } from './palette/nature.js';

export function leafTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d'),
    r = makeRandom(5);
  g.fillStyle = NATURE.leaf.mask;
  for (let i = 0; i < 34; i++) {
    const a = r() * 6.28,
      d = Math.sqrt(r()) * 44;
    g.save();
    g.translate(64 + Math.cos(a) * d, 64 + Math.sin(a) * d);
    g.rotate(r() * 6.28);
    g.beginPath();
    for (let q = 0; q < 10; q++) {
      const w = (q / 10) * 6.283,
        l = q % 2 ? 6 : 15;
      g.lineTo(Math.cos(w) * l, Math.sin(w) * l);
    }
    g.closePath();
    g.fill();
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}
/** Spherical cloud of cards; normals point away from the core, which gives soft tree crowns. */
export function crown(blobs, r, size, cards) {
  const pos = [],
    nor = [],
    uv = [],
    col = [],
    v = new THREE.Vector3(),
    q = new THREE.Quaternion();
  for (const [bx, by, bz, br] of blobs)
    for (let i = 0; i < cards; i++) {
      const a = r() * 6.28,
        y = r() * 2 - 1,
        s = Math.sqrt(1 - y * y),
        n = new THREE.Vector3(Math.cos(a) * s, y, Math.sin(a) * s),
        c = n
          .clone()
          .multiplyScalar(br * (0.72 + r() * 0.34))
          .add(new THREE.Vector3(bx, by, bz));
      q.setFromUnitVectors(
        new THREE.Vector3(0, 0, 1),
        n
          .clone()
          .add(new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5))
          .normalize(),
      );
      const z = size * (0.75 + r() * 0.5),
        sh = lerp(0.62, 1.08, smooth(-1, 0.8, y)) * (0.92 + r() * 0.16);
      for (const [u, w] of [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 0],
        [1, 1],
        [0, 1],
      ]) {
        v.set((u - 0.5) * z, (w - 0.5) * z, 0)
          .applyQuaternion(q)
          .add(c);
        pos.push(v.x, v.y, v.z);
        nor.push(n.x, n.y * 0.8 + 0.2, n.z);
        uv.push(u, w);
        col.push(sh, sh, sh);
      }
    }
  const g = new THREE.BufferGeometry();
  for (const [k, a, n] of [
    ['position', pos, 3],
    ['normal', nor, 3],
    ['uv', uv, 2],
    ['color', col, 3],
  ])
    g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
  return g;
}

export function createTrees(scene, solids, keep = () => true) {
  const r = makeRandom(31),
    spots = [];
  const free = (x, z, d) => spots.every((s) => Math.hypot(s.x - x, s.z - z) > d);
  const put = (x, z, kind, s) => {
    if (!keep(x, z)) return;
    spots.push({ x, z, y: terrain(x, z) - 0.15, kind, s, a: r() * 6.28 });
    if (Math.abs(x) < 200)
      solids.add({
        x0: x - 0.45 * s,
        x1: x + 0.45 * s,
        z0: z - 0.45 * s,
        z1: z + 0.45 * s,
        base: 0,
        top: () => terrain(x, z) + 3.6 * s,
      });
  };
  for (let i = 0; i < 1500 && spots.length < 150; i++) {
    const x = (r() - 0.5) * 400,
      z = 50 + r() * 140;
    if (Math.abs(z - riverZ(x)) < 15 || trail(x, z) > 0.02 || !free(x, z, 7) || (Math.abs(x) < 20 && z < 62)) continue;
    put(x, z, z > 125 || r() < 0.18 ? 1 : 0, 0.85 + r() * 0.7);
  }
  for (let i = 0; i < 900 && spots.length < 215; i++) {
    const x = (r() - 0.5) * 420,
      z = -210 + r() * 220;
    if (paved(x, z) && Math.abs(x) < 168) continue;
    if (!free(x, z, 8)) continue;
    put(x, z, r() < 0.7 ? 1 : 0, 0.8 + r() * 0.7);
  }
  for (const [x, z] of [
    [-34, 13.4],
    [38, 13.6],
    [-128, 13.4],
    [132, 13.4],
    [30, -40],
    [-44, -41],
    [118, -80],
    [-118, -80],
    [-32, -121],
    [34, -121],
  ])
    put(x, z, 0, 0.8);
  const maple = crown(
      [
        [0, 6.2, 0, 2.7],
        [1.9, 5.1, 0.6, 1.9],
        [-1.8, 5.3, -0.7, 2],
        [0.3, 5, -1.9, 1.8],
        [-0.5, 4.8, 1.8, 1.8],
      ],
      r,
      1.9,
      44,
    ),
    pine = crown(
      [
        [0, 3.4, 0, 2.1],
        [0, 5.2, 0, 1.7],
        [0, 6.9, 0, 1.25],
        [0, 8.3, 0, 0.7],
      ],
      r,
      1.35,
      44,
    );
  {
    const p = pine.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * 1.02 + 0.2);
  }
  const leaves = leafTexture(),
    bark = new Kit();
  bark.rod([0, 0, 0], [0.1, 2.6, 0], 0.36, NATURE.tree.bark, 0.24);
  for (const [x, y, z] of [
    [1.6, 4.9, 0.5],
    [-1.5, 5, -0.6],
    [0.2, 5.8, 0],
    [-0.3, 4.6, 1.5],
  ])
    bark.rod([0.1, 2.4, 0], [x, y, z], 0.17, NATURE.tree.bark, 0.07);
  const mat = () =>
    toon({
      side: THREE.DoubleSide,
      alphaMap: null,
      map: leaves,
      alphaTest: 0.5,
      key: 'leaf',
      brush: 0.22,
      fColor:
        '{ float nearCam=length(vViewPosition); if(nearCam<7.&&h12(floor(gl_FragCoord.xy))>smoothstep(3.,7.,nearCam)) discard; }',
      vMain:
        'float sw=sin(uTime*1.7+instanceMatrix[3][0]*.4+position.x)*.09+sin(uTime*4.1+position.z*2.+position.y)*.035; transformed.xz+=sw*(uWind+.35)*max(position.y-2.,0.)*.4;',
      fEnd: 'outgoingLight+=diffuseColor.rgb*vec3(.95,1.,.4)*pow(clamp(dot(-normalize((viewMatrix*vec4(uSun,0.)).xyz),normalize(vViewPosition)),0.,1.),3.)*.5;',
    });
  const tones = [NATURE.tree.mapleLeaves, NATURE.tree.pineLeaves],
    M = new THREE.Matrix4();
  const groups = [
    [maple, spots.filter((s) => !s.kind), tones[0]],
    [pine, spots.filter((s) => s.kind), tones[1]],
  ];
  for (const [geo, list, tone] of groups) {
    const im = new THREE.InstancedMesh(geo, mat(), list.length);
    im.castShadow = im.receiveShadow = true;
    list.forEach((s, i) => {
      im.setMatrixAt(i, M.copy(at(s.x, s.y, s.z, s.a, s.s)));
      im.setColorAt(i, new THREE.Color(tone[(r() * tone.length) | 0]).multiplyScalar(1.05));
    });
    im.frustumCulled = false;
    scene.add(im);
  }
  const trunks = new THREE.InstancedMesh(bark.build(), toon(), spots.length);
  spots.forEach((s, i) => trunks.setMatrixAt(i, at(s.x, s.y, s.z, s.a, s.s)));
  trunks.castShadow = true;
  trunks.frustumCulled = false;
  scene.add(trunks);
  return spots;
}
export function createGrass(scene, map, count) {
  const r = makeRandom(8),
    g = new THREE.InstancedBufferGeometry(),
    pos = [],
    tip = [];
  for (let b = 0; b < 4; b++) {
    const a = b * 1.7,
      x = (b - 1.5) * 0.11,
      w = 0.035,
      h = 0.36 + (b % 3) * 0.13,
      l = 0.1;
    pos.push(
      x - w * Math.cos(a),
      0,
      -w * Math.sin(a),
      x + w * Math.cos(a),
      0,
      w * Math.sin(a),
      x + l * Math.sin(a),
      h,
      l * Math.cos(a),
    );
    tip.push(0, 0, h);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('tip', new THREE.Float32BufferAttribute(tip, 1));
  const seed = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) seed.set([r() * 56, r() * 56, r()], i * 3);
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 3));
  g.instanceCount = count;
  const uAt = { value: new THREE.Vector3() },
    mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        uniforms: { ...U, uMap: { value: map }, uAt, uHaze: { value: new THREE.Color(NATURE.grass.haze) } },
        vertexShader: `attribute float tip; attribute vec3 seed; uniform vec3 uAt; uniform float uTime,uWind; varying float vT,vN; ${MAP_GLSL}
      void main(){ vec2 c=uAt.xz+mod(seed.xy-uAt.xz,56.)-28.; vec4 l=land(c); float s=step(.55,l.g)*smoothstep(28.,21.,distance(c,uAt.xz))*(.7+seed.z*.7); float a=seed.z*40.; vec3 p=position; p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz; p*=s; float gust=sin(c.x*.16+uTime*2.2)*sin(c.y*.13+uTime*1.3); vec2 push=c-uAt.xz; float near=smoothstep(1.3,.2,length(push)); p.xz+=(vec2(.5,.16)*(gust*.5+.6)*(uWind+.25)+normalize(push+.001)*near*.9)*tip; vT=tip; vN=seed.z; gl_Position=projectionMatrix*viewMatrix*vec4(c.x+p.x,l.r+p.y-.02,c.y+p.z,1.); }`,
        fragmentShader:
          'varying float vT,vN; void main(){ vec3 c=mix(vec3(.05,.2,.04),mix(vec3(.24,.5,.08),vec3(.42,.6,.12),step(.6,vN)),vT*1.7); gl_FragColor=vec4(c,1.); }',
      }),
    );
  mesh.frustumCulled = false;
  scene.add(mesh);
  return { at: uAt.value };
}
export function createSky(scene) {
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(800, 32, 20),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: { ...U },
      vertexShader:
        'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
      fragmentShader:
        'varying vec3 vD; uniform vec3 uSun; void main(){ vec3 d=normalize(vD); float h=max(d.y,0.); vec3 c=mix(vec3(.74,.88,.93),vec3(.5,.77,.92),smoothstep(0.,.16,h)); c=mix(c,vec3(.16,.5,.86),smoothstep(.08,.42,h)); c=mix(c,vec3(.04,.25,.66),smoothstep(.35,.95,h)); float s=max(dot(d,uSun),0.); c+=vec3(1.,.93,.7)*(pow(s,14.)*.14+pow(s,90.)*.4); c=mix(c,vec3(1.,.96,.82),smoothstep(.9975,.9982,s)); gl_FragColor=vec4(c,1.); }',
    }),
  );
  dome.frustumCulled = false;
  dome.renderOrder = -10;
  scene.add(dome);
  // Painted cumulus clouds: many circles, violet at the bottom, warm white on top
  const cloud = (seed) => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const g = c.getContext('2d'),
      r = makeRandom(seed),
      puffs = [];
    for (let i = 0; i < 46; i++) {
      const t = r(),
        x = 60 + t * 392,
        top = Math.sin(t * Math.PI) ** 0.8;
      puffs.push([x, 214 - r() * top * 150, 14 + r() * 34 * (0.4 + top)]);
    }
    for (const [dx, dy, col, s] of [
      [0, 5, NATURE.cloud.shade, 1.03],
      [-3, 0, NATURE.cloud.body, 1],
      [-7, -6, NATURE.cloud.light, 0.86],
      [-10, -11, NATURE.cloud.crest, 0.62],
    ]) {
      g.fillStyle = col;
      for (const [x, y, q] of puffs) {
        g.beginPath();
        g.arc(x + dx, y + dy, q * s, 0, 6.3);
        g.fill();
      }
    }
    g.globalCompositeOperation = 'destination-out';
    const f = g.createLinearGradient(0, 196, 0, 232);
    f.addColorStop(0, NATURE.cloud.fadeStart);
    f.addColorStop(1, NATURE.cloud.fadeEnd);
    g.fillStyle = f;
    g.fillRect(0, 190, 512, 66);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const group = new THREE.Group(),
    r = makeRandom(12),
    tex = [3, 9, 21, 44].map(cloud);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * 6.283 + r() * 0.2,
      d = 560 + r() * 160,
      s = 130 + r() * 190,
      m = new THREE.Mesh(
        new THREE.PlaneGeometry(s, s / 2),
        new THREE.MeshBasicMaterial({
          map: tex[i % 4],
          transparent: true,
          depthWrite: false,
          fog: false,
          opacity: 0.95,
        }),
      );
    m.position.set(Math.sin(a) * d, 95 + r() * 190, Math.cos(a) * d);
    m.lookAt(0, 40, 0);
    m.renderOrder = -9;
    group.add(m);
  }
  scene.add(group);
  // Distant table mountains
  const k = new Kit(),
    rr = makeRandom(99);
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * 6.283 + rr() * 0.1,
      d = 330 + rr() * 170,
      w = 26 + rr() * 50,
      h = 60 + rr() * 110;
    k.cyl(
      w * 0.62,
      w,
      h,
      NATURE.mountain.rock[i % 3],
      at(Math.sin(a) * d, h / 2 - 16, Math.cos(a) * d, rr() * 3),
      0,
      9,
    );
    k.cyl(
      w * 0.5,
      w * 0.66,
      h * 0.22,
      NATURE.mountain.top,
      at(Math.sin(a) * d, h * 1.05 - 16, Math.cos(a) * d, rr() * 3),
      0,
      8,
    );
  }
  scene.add(k.mesh(toon({ brush: 0.3 }), false));
  // Paper kites above the town
  const kites = [],
    shapes = NATURE.kite.paper;
  for (let i = 0; i < 9; i++) {
    const q = new Kit(),
      c = shapes[i % 5],
      e = shapes[(i + 3) % 5];
    q.tris([0, 2.2, 0, -1.7, 0.4, 0.2, 0, 0.4, 0, 0, 2.2, 0, 0, 0.4, 0, 1.7, 0.4, 0.2], c);
    q.tris([0, 0.4, 0, -1.7, 0.4, 0.2, 0, -2.4, 0, 0, 0.4, 0, 0, -2.4, 0, 1.7, 0.4, 0.2], e);
    for (let j = 0; j < 9; j++)
      q.tris([-0.28, -2.4 - j * 0.8, 0, 0.28, -2.4 - j * 0.8, 0, 0, -3.1 - j * 0.8, 0], j % 2 ? c : e);
    const m = q.mesh(
      toon({
        side: THREE.DoubleSide,
        key: 'kite',
        vMain: 'transformed.x+=sin(uTime*2.4+position.y*.9)*.12*max(0.,-position.y-1.);',
      }),
      false,
    );
    m.scale.setScalar(1.6 + (i % 3) * 0.6);
    const p = [(r() - 0.5) * 260, 42 + r() * 24, -130 + r() * 130];
    kites.push({ m, p, s: r() * 6 });
    scene.add(m);
  }
  return {
    group,
    update() {
      const t = U.uTime.value,
        w = U.uWind.value;
      group.rotation.y = t * 0.0016;
      for (const { m, p, s } of kites) {
        m.position.set(
          p[0] + Math.sin(t * 0.4 + s) * 5,
          p[1] * (0.42 + 0.58 * Math.min(1, w)) + Math.sin(t * 0.7 + s) * 2 + 14,
          p[2] + Math.cos(t * 0.33 + s) * 4,
        );
        m.rotation.set(-0.5, Math.sin(t * 0.5 + s) * 0.5, Math.sin(t * 0.9 + s) * 0.3);
      }
    },
  };
}
