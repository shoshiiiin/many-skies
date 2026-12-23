// Clothing and colors of the legends. Their rules and abilities are in legends.js.
import { LOOK } from '../scene/dress.js';
import { PEOPLE } from './cast.js';
import { LEGENDS, SELF, unlocked } from './legends.js';
const look = (o) => ({ ...LOOK, ...o });
const LOOKS = {
  jun: PEOPLE.jun.look,
  oda: PEOPLE.oda.look,
  mira: look({
    cloth: '#3a1622',
    dark: '#1a0a12',
    trim: '#e6b0a0',
    red: '#e0353a',
    pants: '#1c1018',
    under: '#0c060a',
    wrap: '#6a3a40',
    sash: '#b8232f',
    metal: '#ffb27a',
    hair: '#1c1218',
    iris: '#ff2f3a',
    shoe: '#12080c',
  }),
  niemand: look({
    cloth: '#3b4238',
    dark: '#1a1e18',
    trim: '#c9cfc0',
    red: '#5a6652',
    pants: '#22261f',
    under: '#0e100c',
    wrap: '#7a8070',
    sash: '#8fa07a',
    metal: '#dfe6d2',
    hair: '#2a2c28',
    iris: '#c8ffd0',
    shoe: '#12140f',
  }),
  kiran: look({
    cloth: '#f3efe4',
    dark: '#2c6f86',
    trim: '#2c8fa8',
    red: '#1f9fb0',
    pants: '#2b3d4d',
    under: '#14202a',
    wrap: '#e9e2cf',
    sash: '#ff9a3a',
    metal: '#ffcf6a',
    hair: '#e8a24a',
    iris: '#2fb0c8',
    shoe: '#22323d',
  }),
  goran: look({
    cloth: '#5a1f1a',
    dark: '#22100e',
    trim: '#d9b26a',
    red: '#d9952f',
    pants: '#2a1a18',
    under: '#120a08',
    wrap: '#8a6a4a',
    sash: '#d9b26a',
    metal: '#e8c27a',
    hair: '#3a1210',
    iris: '#ffb52e',
    shoe: '#160c0a',
  }),
};
export const FORMS = Object.fromEntries(Object.entries(LEGENDS).map(([k, f]) => [k, { ...f, look: LOOKS[k] }]));
export { SELF, unlocked };
