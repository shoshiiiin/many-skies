// Six houses with five skills each. Every character can learn everything; the origin only grants the first one. Pure rules.
/** cost: points, need: one of these must be learned, aktiv: { e: energy, c: cooldown in s } */
import { HOUSE_COLORS } from '../palette/houses.js';
const a = (id, cost, need, e, c) => ({ id, cost, need, aktiv: { e, c } }),
  p = (id, cost, need) => ({ id, cost, need, aktiv: null });
export const HOUSES = {
  glut: {
    tone: HOUSE_COLORS.ember,
    nodes: [
      p('glutauge', 1, []),
      a('feuer', 1, ['glutauge'], 0.22, 3),
      a('spiegel', 2, ['glutauge'], 0.34, 7),
      a('schwarzfeuer', 2, ['feuer', 'spiegel'], 0.45, 12),
      p('finster', 3, ['schwarzfeuer']),
    ],
  },
  blitz: {
    tone: HOUSE_COLORS.lightning,
    nodes: [
      a('schritt', 1, [], 0.12, 2.6),
      p('leicht', 1, ['schritt']),
      a('hand', 2, ['schritt'], 0.28, 4.5),
      a('anker', 2, ['leicht', 'hand'], 0.18, 5),
      a('gewitter', 3, ['anker'], 0.55, 14),
    ],
  },
  schatten: {
    tone: HOUSE_COLORS.shadow,
    nodes: [
      a('doppel', 1, [], 0.36, 14),
      p('haut', 1, ['doppel']),
      a('fessel', 2, ['doppel'], 0.32, 9),
      p('wandel', 2, ['haut', 'fessel']),
      p('tausend', 3, ['wandel']),
    ],
  },
  wind: {
    tone: HOUSE_COLORS.wind,
    nodes: [
      a('kugel', 1, [], 0.26, 4.5),
      p('schwinge', 1, ['kugel']),
      a('aufwind', 2, ['kugel'], 0.16, 6),
      p('ruecken', 2, ['schwinge', 'aufwind']),
      a('wirbel', 3, ['ruecken'], 0.48, 12),
    ],
  },
  wurzel: {
    tone: HOUSE_COLORS.root,
    nodes: [
      a('bluete', 1, [], 0.32, 12),
      p('rinde', 1, ['bluete']),
      a('wall', 2, ['bluete'], 0.28, 7),
      p('saft', 2, ['rinde', 'wall']),
      a('ahne', 3, ['saft'], 0.7, 26),
    ],
  },
  mond: {
    tone: HOUSE_COLORS.moon,
    nodes: [
      a('stoss', 1, [], 0.22, 6),
      p('schwere', 1, ['stoss']),
      a('zug', 2, ['stoss'], 0.22, 6),
      a('phase', 2, ['schwere', 'zug'], 0.28, 9),
      a('stern', 3, ['phase'], 0.68, 20),
    ],
  },
};
export const NODES = Object.fromEntries(
  Object.entries(HOUSES).flatMap(([house, h]) => h.nodes.map((n) => [n.id, { ...n, house, tone: h.tone }])),
);
export const SLOTS = 4,
  PER_LEVEL = 2,
  PER_RIFT = 1;
export const earned = ({ level, rifts = 0, extra = 0 }) => (level - 1) * PER_LEVEL + rifts * PER_RIFT + extra;
export const spent = (learned, home) =>
  learned.reduce((s, id) => s + (id === HOUSES[home]?.nodes[0].id ? 0 : NODES[id].cost), 0);
export const pointsLeft = (who) => Math.max(0, earned(who) - spent(who.learned, who.home));
export function canLearn(id, who) {
  const n = NODES[id];
  return (
    !!n &&
    !who.learned.includes(id) &&
    (!n.need.length || n.need.some((k) => who.learned.includes(k))) &&
    pointsLeft(who) >= n.cost
  );
}
/** Learns a skill; active ones go straight into the first free slot. */
export function learn(id, who) {
  if (!canLearn(id, who)) return who;
  const bar = [...who.bar],
    free = bar.indexOf(null);
  if (NODES[id].aktiv && free >= 0) bar[free] = id;
  return { ...who, learned: [...who.learned, id], bar };
}
/** Puts a skill into a slot; if it already sits in another slot, the two swap. */
export function assign(bar, slot, id) {
  return bar.map((k, i) => (i === slot ? id : k === id ? bar[slot] : k));
}
/** Full reset: only the gift of the character's own house remains. */
export function reset(home) {
  const root = HOUSES[home].nodes[0];
  return { home, learned: [root.id], bar: [root.aktiv ? root.id : null, null, null, null] };
}
export function cleanSkills(raw) {
  const r = raw && typeof raw === 'object' ? raw : {},
    home = Object.hasOwn(HOUSES, r.home) ? r.home : 'schatten',
    base = reset(home),
    learned = [
      ...new Set([
        ...base.learned,
        ...(Array.isArray(r.learned) ? r.learned.filter((k) => Object.hasOwn(NODES, k)) : []),
      ]),
    ],
    seen = new Set();
  const bar = Array.from({ length: SLOTS }, (_, i) => {
    const k = Array.isArray(r.bar) ? r.bar[i] : base.bar[i];
    if (!learned.includes(k) || !NODES[k].aktiv || seen.has(k)) return null;
    seen.add(k);
    return k;
  });
  return { home, learned, bar };
}
