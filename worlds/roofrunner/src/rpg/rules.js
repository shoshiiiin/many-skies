// Combat rules: every enemy has two halves. Sun hits only the body, moon only the mind.
import { stageFor } from './soul.js';
export const SUN = 'sonne',
  MOON = 'mond',
  HALF_OF = { [SUN]: 'body', [MOON]: 'mind' };
export const other = (side) => (side === SUN ? MOON : SUN);
export const FRESH_TURN = 3,
  PARRY = 0.32,
  GAIN = 0.075;
export const newFoe = (body, mind = body) => ({ body, mind, maxBody: body, maxMind: mind });
/** Damage only affects the matching half. dealt 0 = that half is already empty. */
export function strike(foe, side, amount) {
  const k = HALF_OF[side],
    dealt = Math.min(foe[k], Math.max(0, amount));
  return { foe: { ...foe, [k]: foe[k] - dealt }, dealt };
}
/** Techniques are made of both forces and hit both halves, the side being worn harder. */
export function strikeBoth(foe, side, amount) {
  const a = strike(foe, side, amount),
    b = strike(a.foe, other(side), amount * 0.6);
  return { foe: b.foe, dealt: a.dealt + b.dealt };
}
export const isDown = (foe) => foe.body <= 0 && foe.mind <= 0;
/** Energy for your own technique: having just switched sides earns double. */
export const gain = (energy, sinceTurn, dealt) =>
  dealt > 0 ? Math.min(1, energy + GAIN * (sinceTurn < FRESH_TURN ? 2 : 1)) : energy;
/** Devoured echoes make you stronger; returned ones come to help as lights. */
export const might = (soul) => 1 + 0.14 * stageFor(soul, 'finsternis');
export const guard = (soul) => 1 - 0.1 * stageFor(soul, 'einklang');
