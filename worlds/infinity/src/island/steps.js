// The story plan: which steps exist, where they take place and who stands where. Pure data, so the test can check it.
import { PATHS, spline } from './terrain.js';
export const SPOT = {
  platz: { x: 351, z: 334 },
  nord: { x: 344, z: 295, r: 10 },
  start: { x: 322, z: 247 },
  ziel: { x: 15, z: 37 },
  licht1: { x: -258, z: 296 },
  licht2: { x: -458, z: 402 },
  pim: { x: -497, z: 368, r: 9 },
  probe: { x: 486, z: -316, r: 14 },
  tor: { x: -417, z: -166 },
  gipfel: { x: -640, z: -230, r: 17 },
  rand: { x: -90, z: -566 },
  hain: { x: -430, z: 430, r: 15 },
  grund: { x: -90, z: -730, r: 32 },
};
const go = (id, act, spot, r = 5) => ({ id, act, spot, r }),
  rift = (id, act) => ({ id, act, rift: id });
/** act = chapter, spot = place, r = how close you have to get, rift = the rift closed in this step. */
const START = [
    { id: 'intro', act: 0 },
    { id: 'dorf', act: 0, place: 'hafen', r: 62 },
    go('oda', 0, 'platz', 5.5),
    go('start', 1, 'start'),
    go('rennen', 1, 'start', 14),
    rift('wiese', 1),
    go('faden', 2, 'platz', 5.5),
    go('licht1', 3, 'licht1', 6),
    go('licht2', 3, 'licht2', 6),
    go('pim', 3, 'pim', 16),
    rift('bambus', 3),
    go('probe', 4, 'probe', 11),
  ],
  last = { id: 'grund', act: 7, rift: 'krater' };
/** After the trial the plot splits. */
const WAYS = {
  dorf: [
    rift('pfeiler', 4),
    go('nacht', 5, 'nord', 13),
    rift('tore', 6),
    go('gipfel', 6, 'gipfel', 13),
    go('rand', 7, 'rand', 8),
    last,
  ],
  riss: [rift('pfeiler', 4), go('raub', 5, 'nord', 13), rift('tore', 6), go('pakt', 7, 'rand', 8), last],
  frei: [
    rift('pfeiler', 4),
    go('mira', 5, 'hain', 12),
    rift('tore', 6),
    go('goran', 6, 'gipfel', 13),
    go('rat', 7, 'ziel', 9),
    last,
  ],
};
export const PATHS_ALL = Object.keys(WAYS),
  FORK = START.length,
  ENDS = ['dorfGut', 'dorfBoese', 'sturz', 'naht', 'frei'];
const PLANS = Object.fromEntries(Object.entries(WAYS).map(([k, l]) => [k, [...START, ...l]]));
export const stepsOf = (path) => PLANS[path] ?? PLANS.dorf;
export const stepIndex = (id, path = 'dorf') => stepsOf(path).findIndex((s) => s.id === id);
/** Which rift may be open right now. */
export const openRift = (step, path) => stepsOf(path)[step]?.rift ?? null;
export const FATES = ['oda', 'jun', 'vesper'],
  TEAM = 'team';
const VILLAGE = { maren: [327, 337, 2.2], fischer: [322.5, 333, 1.9], baecker: [358, 342.5, -2.2] },
  PLAZA = { oda: [352, 332, -0.8], jun: [355.4, 331.4, -0.9], pim: [349.6, 331, -0.55] };
const RIM = {
  oda: [-86.5, -584, 0],
  pim: [-83, -582.5, -0.2],
  maren: [-93.5, -584, 0.1],
  fischer: [-97, -582.5, 0.3],
  baecker: [-79.8, -580.5, -0.4],
};
/** Who stands where, and when? null = not visible, 'team' = walks along. */
export function stageOf(step, fate = {}, path = 'dorf', ende = null) {
  const id = stepsOf(path)[step]?.id ?? 'frei',
    oda = fate.oda === 'take' ? null : PLAZA.oda,
    home = { ...VILLAGE, oda, jun: null, pim: null, vesper: null };
  switch (id) {
    case 'intro':
    case 'dorf':
    case 'oda':
      return { ...home, ...PLAZA };
    case 'start':
    case 'rennen':
      return { ...home, jun: [319.6, 249.4, 2.3], oda: [11.5, 34.5, 0.4], pim: [18.8, 38.4, -0.3] };
    case 'wiese':
      return { ...home, jun: TEAM, pim: TEAM };
    case 'faden':
      return { ...home, jun: TEAM };
    case 'licht1':
    case 'licht2':
    case 'pim':
      return { ...home, pim: [-499, 366, 0.8] };
    case 'bambus':
      return { ...home, pim: TEAM };
    case 'probe':
      return { ...home, oda: [490.5, -321, -0.7], jun: [486, -318.5, 0], pim: TEAM };
    case 'pfeiler':
      return path === 'riss' ? { ...home, oda: null, jun: TEAM } : { ...home, oda: null, pim: TEAM };
    case 'raub':
      return {
        maren: [350.5, 300.5, -2.4],
        fischer: [336, 299.5, 2],
        baecker: [338, 303, 2.4],
        oda: [345, 291.5, 0],
        pim: [348, 292.6, -0.2],
        jun: TEAM,
        vesper: null,
      };
    case 'pakt':
      return { ...home, vesper: [-90, -584, 0], jun: TEAM };
    case 'mira':
    case 'goran':
      return { ...home, pim: TEAM };
    case 'rat':
      return {
        oda: [12.2, 34.2, 0.2],
        maren: [19.8, 33.6, -0.3],
        fischer: [22.4, 36.2, -0.6],
        baecker: [9.4, 36.4, 0.6],
        pim: TEAM,
        jun: null,
        vesper: null,
      };
    case 'nacht':
      return {
        maren: [350.5, 300.5, -2.4],
        fischer: [336, 299.5, 2],
        baecker: [338, 303, 2.4],
        oda: [345, 291.5, 0],
        jun: null,
        pim: TEAM,
        vesper: null,
      };
    case 'tore':
      return path === 'riss' ? { ...home, jun: TEAM } : { ...home, pim: TEAM };
    case 'gipfel':
      return { ...home, pim: [-417, -169, 0.6], jun: [-644, -239, 0.4] };
    case 'grund':
      if (path === 'riss') return { ...home, jun: TEAM }; // otherwise as at the crater rim
    case 'rand':
      return { ...RIM, oda: oda && RIM.oda, jun: null, vesper: null };
    default:
      if (ende === 'naht') return { ...home, oda, jun: null, pim: PLAZA.pim };
      return { ...home, jun: fate.jun === 'take' ? null : TEAM, pim: fate.jun === 'take' ? PLAZA.pim : TEAM };
  }
}
/** How the village looks at the hero. */
export function moodOf(step, fate = {}, path = 'dorf', ende = null) {
  if (ende === 'naht') return 'still';
  if (fate.oda === 'take' || fate.jun === 'take') return 'angst';
  const id = stepsOf(path)[step]?.id;
  if (id === 'nacht') return 'nacht';
  if (path === 'riss') return ende ? 'warm' : step >= stepIndex('raub', path) ? 'angst' : 'kalt';
  return step > stepIndex(path === 'frei' ? 'rat' : 'nacht', path) - (path === 'frei' ? 1 : 0) ? 'warm' : 'kalt';
}
/** Race course from the north path to the ancient tree, one point per metre. */
export const raceLine = () =>
  spline([[SPOT.start.x, SPOT.start.z], ...PATHS[1].slice(1), [18, 47], [SPOT.ziel.x, SPOT.ziel.z]], 1);
