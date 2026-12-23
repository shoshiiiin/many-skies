// A technique has a body (sun: what it does) and a spirit (moon: what shape it takes). Data only, no rendering.
export const BODIES = {
  glut: { dmg: 1.45, push: 5, heal: 0 },
  stoss: { dmg: 1, push: 17, heal: 0 },
  schutz: { dmg: 0.8, push: 7, heal: 24 },
};
export const SPIRITS = {
  drache: { dmg: 34, count: 1, speed: 26, radius: 1.7 },
  schwarm: { dmg: 10, count: 6, speed: 21, radius: 1 },
  kreis: { dmg: 24, count: 1, speed: 0, radius: 7.5 },
};
export const NAME_MAX = 18,
  COST = 1;
export const FIRST = { body: 'glut', spirit: 'drache', name: '' };
export function stats(t) {
  const b = BODIES[t.body],
    s = SPIRITS[t.spirit];
  return {
    damage: Math.round(s.dmg * b.dmg),
    push: b.push,
    heal: b.heal,
    count: s.count,
    speed: s.speed,
    radius: s.radius,
  };
}
export const valid = (t) => !!t && Object.hasOwn(BODIES, t.body) && Object.hasOwn(SPIRITS, t.spirit);
export const cleanTech = (t) =>
  valid(t)
    ? {
        body: t.body,
        spirit: t.spirit,
        name: String(t.name ?? '')
          .trim()
          .slice(0, NAME_MAX),
      }
    : null;
