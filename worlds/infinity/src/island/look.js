// Appearance of the player's figure: colors, hairstyle, headgear, size, form of address. Only allowed values get through.
import { DYES_PALETTE } from '../palette/dyes.js';
export const STYLES = ['pferdeschwanz', 'kurz', 'locken', 'dutt', 'lang', 'wind', 'wild', 'iro'],
  GEARS = ['nichts', 'band', 'brille', 'nadeln', 'falter', 'strohhut', 'maske', 'hoerner'],
  CALLS = ['sie', 'er'],
  SIZE = [0.88, 1.18];
export const DYES = DYES_PALETTE;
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
