// Appearance of the player's figure: colors, hairstyle, headgear, size, form of address. Only allowed values get through.
export const STYLES = ['pferdeschwanz', 'kurz', 'locken', 'dutt', 'lang', 'wind', 'wild', 'iro'],
  GEARS = ['nichts', 'band', 'brille', 'nadeln', 'falter', 'strohhut', 'maske', 'hoerner'],
  CALLS = ['sie', 'er'],
  SIZE = [0.88, 1.18];
export const DYES = {
  hair: [
    '#1f3148',
    '#17141c',
    '#5a3622',
    '#b5522a',
    '#e8b04a',
    '#f2ead8',
    '#c9cdd8',
    '#d8567a',
    '#5a2f7e',
    '#2f8f7a',
    '#c22a3a',
    '#3f6fd0',
  ],
  iris: ['#d98a1e', '#7a4a2a', '#3f8f4a', '#2f8fc8', '#5b5fe0', '#a04ad0', '#e0203c', '#c9cdd8'],
  cloth: [
    '#1f5563',
    '#e0a52f',
    '#d8553f',
    '#8a2440',
    '#4d6b3a',
    '#262a4e',
    '#6a3f8a',
    '#e2d2b4',
    '#2c2a33',
    '#3f8fb0',
    '#e88aa0',
    '#f0eee6',
  ],
  pants: ['#2b2940', '#17141c', '#5a3d3a', '#33302a', '#3a4a5a', '#7a5a3a', '#d9d2c4', '#5a2036'],
  red: ['#cf3f2b', '#f0b23c', '#2f8f7a', '#3f5fd0', '#8a3fb0', '#f3efe4', '#1c1a22', '#e86a9a'],
  sash: ['#dd9330', '#c9502f', '#aebcf0', '#7fd06a', '#f3efe4', '#2a2430', '#d8567a', '#2c8fa8'],
};
export const FIGURE = {
  style: STYLES[0],
  gear: GEARS[0],
  call: CALLS[0],
  size: 1,
  ...Object.fromEntries(Object.entries(DYES).map(([k, l]) => [k, l[0]])),
};
/** Turns untrusted input into a valid figure; unknown values fall back to the defaults. */
export function cleanFigure(raw) {
  const r = raw && typeof raw === 'object' ? raw : {},
    of = (l, v, d) => (l.includes(v) ? v : d);
  return {
    style: of(STYLES, r.style, FIGURE.style),
    gear: of(GEARS, r.gear, FIGURE.gear),
    call: of(CALLS, r.call, FIGURE.call),
    size: Number.isFinite(r.size) ? Math.min(SIZE[1], Math.max(SIZE[0], r.size)) : 1,
    ...Object.fromEntries(Object.entries(DYES).map(([k, l]) => [k, of(l, r[k], FIGURE[k])])),
  };
}
export const randomFigure = (random = Math.random) => {
  const p = (l) => l[Math.floor(random() * l.length)];
  return {
    style: p(STYLES),
    gear: p(GEARS),
    call: p(CALLS),
    size: Math.round((SIZE[0] + random() * (SIZE[1] - SIZE[0])) * 100) / 100,
    ...Object.fromEntries(Object.entries(DYES).map(([k, l]) => [k, p(l)])),
  };
};
/** A darker tone of the cloth, so patterns and edges match. */
export const shadeOf = (hex, k = 0.55) =>
  `#${[1, 3, 5]
    .map((i) =>
      Math.round(parseInt(hex.slice(i, i + 2), 16) * k)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
/** Texts containing {sie|er}: the chosen form of address decides. */
export const address = (text, call) => text.replace(/\{([^{}|]*)\|([^{}]*)\}/g, (_, a, b) => (call === 'er' ? b : a));
