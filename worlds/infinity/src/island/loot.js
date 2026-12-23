// Loot: four slots, four rarities, random stats. Legendary pieces also grant an ability. Pure rules.
import { NODES } from './skills.js';
import { RARITY } from '../palette/rarity.js';
export const WEAR = ['stirn', 'schal', 'faust', 'siegel'],
  RARE = RARITY,
  BAG_MAX = 40,
  BASES = 4;
/** Stats in percent: base value and gain per level. */
export const STATS = {
  kraft: [5, 0.9],
  schutz: [4, 0.6],
  tempo: [3, 0.25],
  energie: [8, 1.1],
  ruhe: [5, 0.5],
  sonne: [7, 1.2],
  mond: [7, 1.2],
  glueck: [8, 0.8],
};
const LIKES = {
    stirn: ['energie', 'ruhe', 'mond', 'glueck'],
    schal: ['tempo', 'schutz', 'glueck', 'ruhe'],
    faust: ['kraft', 'sonne', 'mond', 'energie'],
    siegel: Object.keys(STATS),
  },
  CHANCE = { echo: 0.24, tier: 0.8, truhe: 1, boss: 1 },
  LUCK = { echo: 0, tier: 0.02, truhe: 0.04, boss: 0.14 },
  GIFTS = Object.keys(NODES).filter((k) => !NODES[k].aktiv);
const pick = (list, r) => list[Math.floor(r() * list.length)];
/** Rolls one item, or nothing. */
export function roll(source, level, random = Math.random, luck = 0) {
  if (random() > CHANCE[source] * (1 + luck / 100)) return null;
  const q = random() - LUCK[source] - luck / 400,
    rare = q < 0.03 ? 3 : q < 0.2 ? 2 : q < 0.52 ? 1 : 0,
    slot = pick(WEAR, random),
    pool = [...LIKES[slot]],
    stats = {};
  for (let i = 0; i <= rare && pool.length; i++) {
    const k = pool.splice(Math.floor(random() * pool.length), 1)[0],
      [base, grow] = STATS[k];
    stats[k] = Math.max(1, Math.round((base + grow * (level - 1)) * (0.8 + 0.35 * random()) * (1 + rare * 0.16)));
  }
  return {
    id: Math.floor(random() * 1e9),
    slot,
    rare,
    base: Math.floor(random() * BASES),
    stats,
    gift: rare === 3 ? pick(GIFTS, random) : null,
  };
}
/** Sums the stats of all worn pieces. */
export const total = (worn) => {
  const sum = Object.fromEntries(Object.keys(STATS).map((k) => [k, 0]));
  for (const i of Object.values(worn)) if (i) for (const [k, v] of Object.entries(i.stats)) sum[k] += v;
  return sum;
};
/** Abilities granted by the worn pieces. */
export const giftsOf = (worn) =>
    Object.values(worn)
      .map((i) => i?.gift)
      .filter(Boolean),
  worth = (i) => 6 + i.rare * 9,
  score = (i) => (i ? Object.entries(i.stats).reduce((s, [k, v]) => s + v / STATS[k][0], 0) + i.rare : 0);
export function cleanItem(i) {
  if (!i || typeof i !== 'object' || !WEAR.includes(i.slot) || !Number.isInteger(i.rare) || !RARE[i.rare]) return null;
  const stats = Object.fromEntries(
    Object.entries(i.stats && typeof i.stats === 'object' ? i.stats : {})
      .filter(([k, v]) => Object.hasOwn(STATS, k) && Number.isFinite(v))
      .map(([k, v]) => [k, Math.min(90, Math.max(1, Math.round(v)))]),
  );
  return {
    id: Number.isFinite(i.id) ? i.id : 0,
    slot: i.slot,
    rare: i.rare,
    base: Number.isInteger(i.base) && i.base >= 0 && i.base < BASES ? i.base : 0,
    stats,
    gift: GIFTS.includes(i.gift) ? i.gift : null,
  };
}
export const cleanBag = (l) => (Array.isArray(l) ? l.map(cleanItem).filter(Boolean).slice(0, BAG_MAX) : []);
export const cleanWorn = (w) =>
  Object.fromEntries(
    WEAR.map((s) => {
      const i = cleanItem(w?.[s]);
      return [s, i?.slot === s ? i : null];
    }),
  );
