// The character's path: harmony (+, giving sun and moon) and darkness (-, devouring light). Pure rules without rendering, so a server can compute them later too.
export const LIMIT = 100,
  STEPS = [15, 40, 70, 100],
  SIDES = ['einklang', 'finsternis'];
const clamp = (v) => Math.max(-LIMIT, Math.min(LIMIT, v));
export const newSoul = () => ({ value: 0, peak: 0, scar: null, turning: null, memory: {}, deeds: [] });
export const sideOf = (v) => (v >= STEPS[0] ? 'einklang' : v <= -STEPS[0] ? 'finsternis' : null);
export const stageOf = (v) => STEPS.filter((s) => Math.abs(v) >= s).length;
/** Stage on a specific side, 0 if you stand on the other one. */
export const stageFor = (soul, side) => (sideOf(soul.value) === side ? stageOf(soul.value) : 0);
/** A deed shifts the path and stays in the memory of the person affected. */
export function deed(soul, { amount, who = null, text = '' }) {
  const value = clamp(soul.value + amount),
    old = sideOf(soul.peak),
    peak = Math.abs(value) > Math.abs(soul.peak) && (!old || sideOf(value) === old) ? value : soul.peak;
  const memory = who ? { ...soul.memory, [who]: (soul.memory[who] ?? 0) + amount } : soul.memory,
    deeds = text ? [{ text, amount }, ...soul.deeds].slice(0, 12) : soul.deeds;
  // Turning back: whoever has gone far and leaves that side keeps one technique as a scar.
  const left = old && stageOf(soul.peak) >= 2 && sideOf(value) !== old;
  return { ...soul, value, memory, deeds, peak: left ? value : peak, turning: left ? old : soul.turning };
}
export const keepScar = (soul, id) => ({ ...soul, scar: id, turning: null });
export const mood = (soul, who) => {
  const m = soul.memory[who] ?? 0;
  return m <= -5 ? 'angst' : m >= 5 ? 'freund' : 'fremd';
};
/** Making amends raises the memory to zero, not above. */
export const makeUp = (soul, who, amount) => {
  const s = deed(soul, { amount, text: 'Etwas wiedergutgemacht' });
  return { ...s, memory: { ...s.memory, [who]: 0 } };
};
