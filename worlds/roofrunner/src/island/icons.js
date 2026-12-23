// Small icons for abilities, loot and legends, 24 × 24, only lines and filled shapes.
const PATHS = {
  glutauge:
    'M2 12c3-5 6.500-7 10-7s7 2 10 7c-3 5-6.500 7-10 7S5 17 2 12zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm0 2.500 1 1.500-1 1.500-1-1.500z',
  feuer: 'M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2.500-6.500C10.500 9 11 10 11 12c2-2 2-6 1-10z',
  spiegel: 'M12 2a7 8 0 1 0 0 16 7 8 0 0 0 0-16zm0 2.500a4.500 5.500 0 0 1 0 11zM10.500 18h3v4h-3z',
  schwarzfeuer:
    'M12 1c2 5 7 6 7 13a7 7 0 0 1-14 0c0-3 1-5 3-7 0 3 1 4 2 4 1-3 2-6 2-10zm0 12c-2 2-2.500 3-2.500 4.500a2.500 2.500 0 0 0 5 0C14.500 16 14 15 12 13z',
  finster: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 3a6 6 0 1 1 0 12 6 6 0 0 1 0-12zm3 3a3 3 0 1 0 0 6z',
  schritt: 'M13 1 5 13h5l-2 10 10-14h-6z',
  leicht: 'M3 15c4 0 6-2 7-6l3 4 8 2v4H3zM14 3l7 3-7 1zM12 8l8 2-7 .8z',
  hand: 'M4 9h5l6-3 5 3v6l-5 3-6-3H4zM17 1l-2 4 3-.5zM22 4l-4 2.500 3 1zM17 23l-2-4 3 .5z',
  anker: 'M12 2l5 6-5 9-5-9zM12 17v5M8 22h8',
  gewitter:
    'M5 9a4 4 0 0 1 7-3 4 4 0 0 1 7 3 3 3 0 0 1 0 5H6a3 3 0 0 1-1-5zM8 15l-2 4h2l-1 4 4-6H9zM16 15l-2 4h2l-1 4 4-6h-2z',
  doppel:
    'M8 3a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM3 20c0-6 2-9 5-9s5 3 5 9zM16 5a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5zM15 20c0-4-.5-6-1.500-8 4-1.500 7 2 7 8z',
  haut: 'M12 2l8 3v7c0 5-3 8-8 10-5-2-8-5-8-10V5zM12 5v14c3-1.500 5-3.500 5-7V7z',
  fessel:
    'M7 7a4 4 0 0 1 6 0l1 1-2 2-1-1a1.500 1.500 0 0 0-2 2l1 1-2 2-1-1a4 4 0 0 1 0-6zM17 17a4 4 0 0 1-6 0l-1-1 2-2 1 1a1.500 1.500 0 0 0 2-2l-1-1 2-2 1 1a4 4 0 0 1 0 6z',
  wandel:
    'M12 2a10 10 0 0 1 9 6l-3 1a7 7 0 0 0-12-1l3 2-7 2 1-7 2 1.500A10 10 0 0 1 12 2zM12 22a10 10 0 0 1-9-6l3-1a7 7 0 0 0 12 1l-3-2 7-2-1 7-2-1.500A10 10 0 0 1 12 22z',
  tausend:
    'M12 2a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5zM5 6a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM19 6a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM8 21c0-8 1-12 4-12s4 4 4 12zM1 21c0-6 1-9 4-9 1 0 1.500.5 2 1.500-.5 2-.8 4-.8 7.500zM23 21c0-6-1-9-4-9-1 0-1.500.5-2 1.500.5 2 .8 4 .8 7.500z',
  kugel: 'M12 3a9 9 0 1 1-9 9h3a6 6 0 1 0 6-6zM12 8a4 4 0 1 1-4 4h2a2 2 0 1 0 2-2z',
  schwinge: 'M1 14C6 5 14 3 23 4c-3 2-4 3-5 5l-3 0-2 4-3-.5L8 17l-2-2z',
  aufwind: 'M12 1l7 8h-4v5H9V9H5zM7 16h10v2H7zM9 20h6v2H9z',
  ruecken:
    'M2 7h11a2.500 2.500 0 1 0-2.500-2.500h2A4.500 4.500 0 1 1 13 9.500H2zM2 12h16a3.500 3.500 0 1 1-3.500 3.500h2A1.500 1.500 0 1 0 18 14.500H2zM2 17h8v2H2z',
  wirbel: 'M3 3h18v3H3zM5 8h14v3H5zM8 13h10v3H8zM10 18h5v2h-5zM12 21h2v2h-2z',
  bluete:
    'M12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM12 1c2.500 2 2.500 5 0 7-2.500-2-2.500-5 0-7zM12 16c2.500 2 2.500 5 0 7-2.500-2-2.500-5 0-7zM1 12c2-2.500 5-2.500 7 0-2 2.500-5 2.500-7 0zM16 12c2-2.500 5-2.500 7 0-2 2.500-5 2.500-7 0z',
  rinde: 'M5 2h14v20H5zM8 5v14h2V5zM12 4v6h2V4zM12 13v7h2v-7zM16 6v11h1V6z',
  wall: 'M3 22 6 7l3 15zM9 22l3-20 4 20zM16 22l2-12 4 12z',
  saft: 'M12 2c4 6 6.500 9 6.500 13a6.500 6.500 0 0 1-13 0C5.500 11 8 8 12 2zM9 14c0 3 1 4 3 5-3 .5-5-2-3-5z',
  ahne: 'M12 1a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM2 22c0-8 4-12 10-12s10 4 10 12h-5v-6l-2 6H9l-2-6v6z',
  stoss: 'M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM12 0l3 4H9zM12 24l-3-4h6zM0 12l4-3v6zM24 12l-4 3V9z',
  schwere: 'M4 9h16l3 12H1zM12 2a4 4 0 0 1 3 6H9a4 4 0 0 1 3-6z',
  zug: 'M12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM12 7 9 3h6zM12 17l3 4H9zM7 12l-4 3V9zM17 12l4-3v6z',
  phase:
    'M9 3a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM4 21c0-7 2-11 5-11 1.500 0 2.700 1 3.500 2.500L10 21zM14 4h2v2h-2zM17 8h2v2h-2zM14 11h2v2h-2zM18 13h2v2h-2zM14 16h2v2h-2zM18 19h2v2h-2z',
  stern: 'M2 2l9 7M5 1l7 7M1 5l7 7M15 9a6.500 6.500 0 1 1 0 13 6.500 6.500 0 0 1 0-13z',
  stirn: 'M2 9c6-3 14-3 20 0v5c-6-3-14-3-20 0zM19 14l3 7-5-3z',
  schal: 'M4 4c5 4 11 4 16 0v5c-3 2-5 3-8 3l5 10h-5L8 11C6 11 5 10 4 9z',
  faust: 'M5 8h3V5h3v3h2V5h3v3h3v7l-4 6H8l-3-6z',
  siegel: 'M12 1l4 5 6 2-4 5 1 7-7-2-7 2 1-7-4-5 6-2z',
  selbst: 'M12 2a5 5 0 1 1 0 10 5 5 0 0 1 0-10zM3 22c0-6 4-9 9-9s9 3 9 9z',
  jun: 'M12 3a9 9 0 0 1 0 18zM12 3a9 9 0 0 0 0 18v-2a7 7 0 0 1 0-14z',
  oda: 'M12 1l9 9-9 13L3 10zM12 4v15l6-9z',
  mira: 'M12 6c3-5 10-5 10 0s-5 6-8 6c4 0 5 3 4 6s-5 2-6-2c-1 4-5 5-6 2s0-6 4-6c-3 0-8-1-8-6s7-5 10 0z',
  niemand:
    'M12 2c6 0 8 4 8 9s-3 11-8 11-8-6-8-11 2-9 8-9zM8 9a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM12.500 3l1 5-1.500 4 1.500 4-1 5-1.500-5 1-4-1.500-4z',
  kiran: 'M2 5h20v14H2zM4 7l8 6 8-6zM4 9v8h16V9l-8 6z',
  goran: 'M1 22 9 5l4 7 3-4 7 14zM9 9l-3 7 3-2 2 3 1-3z',
};
const LINES = new Set(['anker', 'stern']);
export function icon(id) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'),
    p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('aria-hidden', 'true');
  s.classList.add('zeichen');
  p.setAttribute('d', PATHS[id] ?? PATHS.selbst);
  p.setAttribute('fill-rule', 'evenodd');
  if (LINES.has(id)) {
    p.setAttribute('stroke', 'currentColor');
    p.setAttribute('stroke-width', '2');
  }
  s.append(p);
  return s;
}
export const ICONS = Object.keys(PATHS);
