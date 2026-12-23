// Save game: a flat object. Everything read is validated; broken parts fall back to the starting values.
import { newSoul, SIDES } from './soul.js';
import { cleanTech } from './tech.js';
export const KEY = 'dachlaeufer.rpg.2',
  LAST_STEP = 5;
export const OUTFITS = ['teich', 'morgen', 'nacht', 'moos', 'kirsche'],
  HAIRS = ['tinte', 'kastanie', 'silber', 'kupfer', 'pflaume'];
export const LOOK = { name: 'Suri', outfit: OUTFITS[0], hair: HAIRS[0] };
export const fresh = () => ({
  look: { ...LOOK },
  soul: newSoul(),
  tech: null,
  step: 0,
  given: 0,
  taken: 0,
  falls: 0,
  time: 0,
});
const num = (v, d, a, b) => (Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d),
  obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
export const cleanName = (v) =>
  String(v ?? '')
    .replace(/[<>&"']/g, '')
    .trim()
    .slice(0, 14) || LOOK.name;
export function clean(raw) {
  const f = fresh(),
    r = obj(raw),
    l = obj(r.look),
    s = obj(r.soul),
    count = (k) => Math.round(num(r[k], 0, 0, 999));
  const memory = Object.fromEntries(Object.entries(obj(s.memory)).filter(([, v]) => Number.isFinite(v)));
  return {
    look: {
      name: cleanName(l.name),
      outfit: OUTFITS.includes(l.outfit) ? l.outfit : LOOK.outfit,
      hair: HAIRS.includes(l.hair) ? l.hair : LOOK.hair,
    },
    soul: {
      ...f.soul,
      value: num(s.value, 0, -100, 100),
      peak: num(s.peak, 0, -100, 100),
      scar: typeof s.scar === 'string' ? s.scar : null,
      turning: SIDES.includes(s.turning) ? s.turning : null,
      memory,
      deeds: (Array.isArray(s.deeds) ? s.deeds : [])
        .slice(0, 12)
        .map((d) => ({ text: String(d?.text ?? ''), amount: num(d?.amount, 0, -100, 100) })),
    },
    tech: cleanTech(r.tech),
    step: Math.round(num(r.step, 0, 0, LAST_STEP)),
    given: count('given'),
    taken: count('taken'),
    falls: count('falls'),
    time: num(r.time, 0, 0, 1e6),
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
