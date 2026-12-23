// The enemy: an echo made of ink. Black body, white wooden mask, torn strips; it disintegrates with a glowing edge.
import * as THREE from 'three';
import { Kit, at } from '../kit.js';
import { toon } from '../toon.js';
import { ribbon } from '../rpg/outfit.js';
import { sceneMeshes, wearOutfit, LOOK_ECHO } from './dress.js';
import { SCENE } from '../palette/scene.js';
/** o: colors of robe, mask and tatters, plus a halo of rays for the sun warden. */
export function makeEcho(hero, o = {}) {
  const {
    look = LOOK_ECHO,
    face = SCENE.echo.mask,
    horn = SCENE.echo.horn,
    ragColor = SCENE.echo.rags,
    skin = SCENE.echo.skin,
    collar = SCENE.echo.collar,
    glow = SCENE.echo.glow,
    halo = false,
    size = 1.4,
  } = o;
  const scene = hero.vrm.scene,
    uGone = { value: 1 },
    dissolve = {
      uniforms: { uGone },
      fDecl: 'uniform float uGone;',
      fColor: 'float dn=vn(vWp.xy*9.+vWp.z*7.)*.7+vn(vWp.yz*23.)*.3; if(dn<uGone*1.05-.02) discard;',
      fEnd: 'outgoingLight+=vec3(2.6,.7,.25)*smoothstep(.07,.0,dn-uGone*1.05)*step(.02,uGone);',
    };
  const robe = wearOutfit(hero, look, { key: 'echo', ...dissolve });
  const body = toon({
    vertexColors: false,
    key: 'echo',
    brush: 0.1,
    ...dissolve,
    fEnd: `{ vec3 vv=normalize(vViewPosition); outgoingLight=mix(outgoingLight,vec3(.34,.2,.55),pow(1.-clamp(dot(normal,vv),0.,1.),2.6)*.55); }${dissolve.fEnd}`,
  });
  body.color.set(skin);
  for (const m of sceneMeshes(hero)) {
    if (m.userData.garment) continue;
    const names = [m.material].flat().map((q) => q.name);
    if (
      names.some(
        (n) =>
          n.includes('Hair_') ||
          n.includes('EyeIris') ||
          n.includes('Highlight') ||
          n.includes('FaceBrow') ||
          n.includes('FaceEye') ||
          n.includes('EyeWhite'),
      )
    ) {
      m.visible = false;
      continue;
    }
    m.material = body;
    m.geometry.clearGroups();
  }
  const shell = toon({ key: 'maske', brush: 0.12, side: THREE.DoubleSide, ...dissolve }),
    rag = toon({ key: 'fetzen', side: THREE.DoubleSide, brush: 0.2, vertexColors: false, ...dissolve });
  rag.color.set(ragColor);
  const head = new THREE.Group(),
    neck = new THREE.Group(),
    mounts = { head, neck };
  scene.add(head, neck);
  {
    const k = new Kit(),
      g = new THREE.SphereGeometry(0.128, 36, 26, Math.PI / 2 - 1.12, 2.24, 0.72, 1.62),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) / 0.128,
        x = p.getX(i) / 0.128;
      p.setXYZ(
        i,
        p.getX(i) * (0.94 - Math.max(0, -y) * 0.34),
        p.getY(i) * (y < 0 ? 1.34 : 1.12),
        p.getZ(i) * 0.96 + Math.max(0, -y) * 0.018 + (Math.abs(x) < 0.14 && y < 0.2 && y > -0.35 ? 0.008 : 0),
      );
    }
    g.computeVertexNormals();
    k.add(g, face, at(0, 0.075, 0.008));
    for (const s of [-1, 1]) {
      k.add(
        new THREE.SphereGeometry(1, 16, 8),
        SCENE.echo.ink,
        at(s * 0.045, 0.092, 0.118, s * 0.36, [0.026, 0.0085, 0.008], 0, s * 0.42),
      );
      k.add(
        new THREE.SphereGeometry(1, 12, 8),
        glow,
        at(s * 0.044, 0.091, 0.1255, s * 0.36, [0.009, 0.0042, 0.004], 0, s * 0.42),
        5,
      );
      k.add(new THREE.ConeGeometry(0.02, 0.17, 10), horn, at(s * 0.078, 0.232, 0.03, 0, 1, -0.22, s * -0.42));
      k.add(
        new THREE.ConeGeometry(0.0085, 0.05, 8),
        SCENE.echo.hornTip,
        at(s * 0.11, 0.302, 0.014, 0, 1, -0.22, s * -0.42),
      );
    }
    k.box(0.009, 0.125, 0.006, SCENE.echo.maskPaint, at(0, 0.142, 0.133, 0, 1, -0.18));
    k.box(0.052, 0.0055, 0.006, SCENE.echo.ink, at(0, 0.0, 0.124));
    for (const s of [-1, 1])
      k.box(0.006, 0.05, 0.006, SCENE.echo.maskPaint, at(s * 0.047, 0.04, 0.112, s * 0.4, 1, 0.1));
    k.add(new THREE.SphereGeometry(0.124, 24, 18), SCENE.echo.hood, at(0, 0.09, -0.012, 0, [0.98, 1.12, 1]));
    if (halo) {
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * 6.283,
          l = i % 2 ? 0.13 : 0.21;
        k.add(
          new THREE.ConeGeometry(0.019, l, 4),
          SCENE.echo.halo,
          at(Math.sin(a) * (0.235 + l / 2), 0.12 + Math.cos(a) * (0.235 + l / 2), -0.075, 0, [1, 1, 0.4], 0, -a),
          1.3,
        );
      }
      k.add(new THREE.TorusGeometry(0.225, 0.013, 8, 48), SCENE.echo.halo, at(0, 0.12, -0.075), 1.3);
    }
    head.add(k.mesh(shell));
  }
  {
    const k = new Kit();
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * 6.283;
      k.add(
        new THREE.ConeGeometry(0.05, 0.26 + 0.08 * Math.sin(i * 5.1), 6),
        collar[i % 3 ? 0 : 1],
        at(Math.sin(a) * 0.115, 0.0 - 0.02 * Math.cos(a), Math.cos(a) * 0.09, a, 1, 2.35),
      );
    }
    neck.add(k.mesh(shell));
  }
  // Cloak of torn strips: all around the shoulders, beneath it the hero's cut in ink
  const strip = (at, a, len, wide, rx, rz, y) => ({ at, a, rx, rz, y, t: ribbon(len, wide, rag, 12) }),
    wild = (i) => Math.abs(Math.sin(i * 2.3 + 0.7));
  const rags = [
    ...Array.from({ length: 17 }, (_, i) => {
      const a = 0.95 + (i / 16) * (Math.PI * 2 - 1.9);
      return strip('neck', a, 0.62 + 0.42 * wild(i) + (Math.cos(a) < 0 ? 0.3 : 0), 0.15, 0.165, 0.1, -0.055);
    }),
  ];
  for (const q of rags) scene.add(q.t.mesh);
  const human = hero.vrm.humanoid,
    joint = Object.fromEntries(hero.joints.map((j) => [j.name, j])),
    anchor = new THREE.Vector3(),
    across = new THREE.Vector3();
  let time = 0;
  scene.scale.set(size * 1.014, size * 0.986, size * 1.014);
  hero.vrm.springBoneManager = undefined; // Hair is covered; its spring physics would only cost time
  return {
    uGone,
    update(dt, wind) {
      time += dt;
      robe.update(dt, wind);
      scene.updateWorldMatrix(true, true);
      for (const [n, g] of Object.entries(mounts)) {
        scene.worldToLocal(human.getRawBoneNode(n).getWorldPosition(g.position));
        g.quaternion.copy(joint[n].world);
      }
      rags.forEach(({ t, a, at: on, rx, rz, y }, i) => {
        const g = mounts[on];
        anchor
          .set(Math.sin(a) * rx, y, Math.cos(a) * rz)
          .applyQuaternion(g.quaternion)
          .add(g.position);
        across.set(Math.cos(a), 0, -Math.sin(a)).applyQuaternion(g.quaternion);
        t.step(dt, anchor, across, wind, time, i * 1.3);
      });
    },
  };
}
