// Save data of the island. It shares character, technique and path with chapter 1; only what happened on the island is stored here.
import { PLACE, RIFTS, HALF } from './terrain.js';
import { stepsOf, FATES, PATHS_ALL, FORK, ENDS } from './steps.js';
import { cleanSkills, reset } from './skills.js';
import { LEGENDS, SELF } from './legends.js';
import { cleanBag, cleanWorn } from './loot.js';
import { cleanFigure, FIGURE } from './look.js';
export { openStore } from '../rpg/store.js';
export const KEY = 'dachlaeufer.insel.1',
  CRANES_MAX = 99;
export const fresh = () => ({
  shrines: [],
  rifts: [],
  cranes: [],
  xp: 0,
  last: 'klippe',
  here: null,
  met: false,
  time: 0,
  story: 0,
  fate: {},
  path: null,
  ende: null,
  made: false,
  figure: { ...FIGURE },
  skills: reset('schatten'),
  extra: 0,
  forms: [],
  form: SELF,
  bag: [],
  worn: cleanWorn(null),
  chests: [],
});
const LOWEST = -20,
  HIGHEST = 900;
/** Where the hero stood last. Null means: start at the last shrine. */
function cleanHere(v) {
  const { x, y, z, yaw } = v && typeof v === 'object' ? v : {},
    ok =
      [x, y, z, yaw].every(Number.isFinite) && Math.max(Math.abs(x), Math.abs(z)) < HALF && y > LOWEST && y < HIGHEST;
  return ok ? { x, y, z, yaw } : null;
}
const list = (v, ok) => [...new Set(Array.isArray(v) ? v : [])].filter(ok);
export function clean(raw) {
  const r = raw && typeof raw === 'object' ? raw : {},
    places = Object.keys(PLACE),
    num = (v, max) => (Number.isFinite(v) ? Math.min(max, Math.max(0, v)) : 0),
    shrines = list(r.shrines, (s) => places.includes(s));
  // Saves from before the story keep shrines, cranes and level; the rifts are now part of the plot and open again
  const told = Number.isInteger(r.story),
    fate = r.fate && typeof r.fate === 'object' ? r.fate : {};
  const path = PATHS_ALL.includes(r.path) ? r.path : null,
    forms = list(r.forms, (k) => Object.hasOwn(LEGENDS, k)),
    role = {
      path,
      ende: ENDS.includes(r.ende) ? r.ende : null,
      made: r.made === true,
      figure: cleanFigure(r.figure),
      skills: cleanSkills(r.skills),
      extra: Math.round(num(r.extra, 40)),
      forms,
      form: forms.includes(r.form) ? r.form : SELF,
      bag: cleanBag(r.bag),
      worn: cleanWorn(r.worn),
      chests: list(r.chests, (n) => Number.isInteger(n) && n >= 0 && n < 99),
    };
  return {
    ...role,
    story: told ? Math.min(path ? stepsOf(path).length : FORK - 1, Math.max(0, r.story)) : 0,
    fate: Object.fromEntries(FATES.filter((k) => ['give', 'take'].includes(fate[k])).map((k) => [k, fate[k]])),
    shrines,
    rifts: list(told ? r.rifts : [], (s) => RIFTS.some((q) => q.id === s)),
    cranes: list(r.cranes, (n) => Number.isInteger(n) && n >= 0 && n < CRANES_MAX),
    xp: Math.round(num(r.xp, 1e6)),
    last: shrines.includes(r.last) ? r.last : 'klippe',
    here: cleanHere(r.here),
    met: told && r.met === true,
    time: num(r.time, 1e7),
  };
}
export function load(store) {
  try {
    const t = store.getItem(KEY);
    return t ? clean(JSON.parse(t)) : null;
  } catch {
    return null;
  }
}
export function write(store, state) {
  try {
    store.setItem(KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}
export const XP = { echo: 14, boss: 90, crane: 9, shrine: 24 };
export const levelOf = (xp) => 1 + Math.floor(Math.sqrt(xp / 30));
/** Enemies grow along: more life per level and harder hits, a bit more slowly than the hero. */
export const TOUGH = 5,
  TOUGH_BOSS = 11,
  hardness = (level) => 1 + 0.05 * (level - 1);
export const powerOf = (xp) => 1 + 0.09 * (levelOf(xp) - 1);
