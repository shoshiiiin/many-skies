// The hero's wardrobe: colors, hairstyle, headgear and size, for the own character and for every legend.
import * as THREE from 'three';
import { toon, ink } from '../toon.js';
import { LOOK } from '../scene/dress.js';
import { crest } from './headgear.js';
import { FORMS, SELF } from './outfits.js';
import { shadeOf } from './look.js';
/** The base model's hair lies closer to the head, so the headgear sits lower there. [height, width, height of the piece, depth] */
const LOW = { band: [-0.03, 0.78, 0.88, 0.93], brille: [-0.03, 0.8, 0.9, 0.94], strohhut: [-0.05, 0.94, 1, 0.94] },
  NONE = [0, 1, 1, 1];
export const lookFrom = (f) => ({
  ...LOOK,
  cloth: f.cloth,
  dark: shadeOf(f.cloth),
  pants: f.pants,
  red: f.red,
  sash: f.sash,
  hair: f.hair,
  iris: f.iris,
});
export function createWardrobe(hero, outfit) {
  const scene = hero.vrm.scene,
    human = hero.vrm.humanoid,
    joint = Object.fromEntries(hero.joints.map((j) => [j.name, j])),
    hair = [],
    group = new THREE.Group(),
    cloth = toon({ brush: 0.07, key: 'kopfputz', side: THREE.DoubleSide }),
    empty = crest('', '', LOOK).build(),
    mesh = new THREE.Mesh(empty, cloth),
    line = new THREE.Mesh(empty, ink);
  let shown = '',
    seat = NONE;
  scene.traverse((o) => {
    if (o.isSkinnedMesh && [o.material].flat().some((m) => m.name.includes('Hair') || m.name.includes('HAIR')))
      hair.push(o);
  });
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = line.frustumCulled = false;
  group.add(mesh, line);
  scene.add(group);
  return {
    /** Changes the outfit. tint: colors added by the path of the soul. */
    wear(form, figure, tint = null) {
      const F = form === SELF ? null : FORMS[form],
        style = F?.hair ?? figure.style,
        gear = F?.gear ?? figure.gear,
        look = { ...(F?.look ?? lookFrom(figure)), ...(F ? null : tint?.(lookFrom(figure))) };
      outfit.recolor(look);
      for (const m of hair) m.visible = style === 'pferdeschwanz';
      const key = [style, gear, look.hair, look.red, look.metal, look.trim, look.iris].join();
      if (key !== shown) {
        shown = key;
        seat = (style === 'pferdeschwanz' && LOW[gear]) || NONE;
        group.scale.set(seat[1], seat[2], seat[3]);
        const old = mesh.geometry;
        mesh.geometry = line.geometry =
          style === 'pferdeschwanz' && gear === 'nichts'
            ? empty
            : crest(style === 'pferdeschwanz' ? '' : style, gear, look).build();
        if (old !== empty) old.dispose();
      }
      return { size: F?.size ?? figure.size, tone: look.red };
    },
    outfit: {
      ...outfit,
      update(dt, wind) {
        outfit.update(dt, wind);
        scene.worldToLocal(human.getRawBoneNode('head').getWorldPosition(group.position));
        group.quaternion.copy(joint.head.world);
        group.translateY(seat[0]);
      },
    },
  };
}
