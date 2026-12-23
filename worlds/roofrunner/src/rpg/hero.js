// Anime character from a VRM file: model, facial expressions and hair physics from three-vrm, animations from clips.js.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';
import { mix } from './clips.js';
const FINGERS = [
  ['index', 'Index'],
  ['middle', 'Middle'],
  ['ring', 'Ring'],
  ['pinky', 'Little'],
];
/** Our joint name -> VRM joint name. */
const MAP = {
  pelvis: 'hips',
  spine_01: 'spine',
  spine_02: 'chest',
  spine_03: 'upperChest',
  neck_01: 'neck',
  Head: 'head',
};
for (const [s, side] of [
  ['l', 'left'],
  ['r', 'right'],
]) {
  Object.assign(MAP, {
    [`clavicle_${s}`]: `${side}Shoulder`,
    [`upperarm_${s}`]: `${side}UpperArm`,
    [`lowerarm_${s}`]: `${side}LowerArm`,
    [`hand_${s}`]: `${side}Hand`,
    [`thigh_${s}`]: `${side}UpperLeg`,
    [`calf_${s}`]: `${side}LowerLeg`,
    [`foot_${s}`]: `${side}Foot`,
    [`ball_${s}`]: `${side}Toes`,
    [`thumb_01_${s}`]: `${side}ThumbMetacarpal`,
    [`thumb_02_${s}`]: `${side}ThumbProximal`,
    [`thumb_03_${s}`]: `${side}ThumbDistal`,
  });
  for (const [a, b] of FINGERS)
    ['Proximal', 'Intermediate', 'Distal'].forEach((p, i) => {
      MAP[`${a}_0${i + 1}_${s}`] = `${side}${b}${p}`;
    });
}
const BLINK_EVERY = 3.4,
  BLINK_TIME = 0.16;
export async function createHero(lib, url = 'data/juno.vrm') {
  const loader = new GLTFLoader();
  loader.register((parser) => new VRMLoaderPlugin(parser));
  const { vrm } = (await loader.loadAsync(url)).userData;
  if (!vrm) throw new Error(`${url} ist keine VRM-Datei`);
  VRMUtils.removeUnnecessaryVertices(vrm.scene);
  vrm.scene.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.frustumCulled = false;
    }
  });
  const human = vrm.humanoid,
    joints = lib.names
      .map((n, i) => ({ i, name: MAP[n], node: MAP[n] && human.getNormalizedBoneNode(MAP[n]) }))
      .filter((j) => j.node),
    byNode = new Map(joints.map((j) => [j.node, j]));
  for (const j of joints) {
    let p = j.node.parent;
    while (p && !byNode.has(p)) p = p.parent;
    j.parent = byNode.get(p) ?? null;
    j.world = new THREE.Quaternion();
    j.local = new THREE.Quaternion();
  }
  const hips = human.getNormalizedBoneNode('hips'),
    rest = hips.position.clone(),
    scale = rest.y / lib.hipHeight,
    rot = new Float32Array(lib.names.length * 4),
    hip = new Float32Array(3),
    find = Object.fromEntries(joints.map((j) => [j.name, j]));
  // Arms back while sprinting: target direction relative to the parent joint, left mirrored to right
  const back = Object.fromEntries(
    ['left', 'right'].map((side) => {
      const s = side === 'left' ? 1 : -1,
        aim = (x, y, z) =>
          new THREE.Quaternion().setFromUnitVectors(
            new THREE.Vector3(s, 0, 0),
            new THREE.Vector3(x * s, y, z).normalize(),
          );
      return [
        side,
        { UpperArm: aim(0.34, -0.42, -0.86), LowerArm: aim(0.985, 0.08, -0.14), Hand: aim(1, 0.02, -0.04) },
      ];
    }),
  );
  let clock = 0;
  return {
    root: vrm.scene,
    vrm,
    joints,
    scale,
    /** layers: animations; arms: 0..1 arms back; mood: { happy: 0.5 } */
    pose(dt, layers, { arms = 0, mood = {} } = {}) {
      clock += dt;
      mix(lib, layers, rot, hip);
      for (const j of joints)
        j.local.set(rot[j.i * 4], rot[j.i * 4 + 1], rot[j.i * 4 + 2], rot[j.i * 4 + 3]).normalize();
      if (arms > 0)
        for (const side of ['left', 'right'])
          for (const part of ['UpperArm', 'LowerArm', 'Hand']) find[side + part].local.slerp(back[side][part], arms);
      for (const j of joints) {
        j.node.quaternion.copy(j.local);
        if (j.parent) j.world.multiplyQuaternions(j.parent.world, j.local);
        else j.world.copy(j.local);
      }
      hips.position.set(rest.x + hip[0] * scale, rest.y + hip[1] * scale, rest.z + hip[2] * scale);
      const face = vrm.expressionManager;
      if (face) {
        const b = clock % BLINK_EVERY;
        face.setValue('blink', b < BLINK_TIME ? Math.sin((b / BLINK_TIME) * Math.PI) : 0);
        for (const n of ['happy', 'angry', 'surprised', 'relaxed']) face.setValue(n, mood[n] ?? 0);
      }
      vrm.update(dt);
    },
    dispose() {
      vrm.scene.removeFromParent();
      VRMUtils.deepDispose(vrm.scene);
    },
  };
}
