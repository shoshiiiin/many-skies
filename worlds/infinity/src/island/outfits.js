// Clothing and colors of the legends. Their rules and abilities are in legends.js.
import { LOOK } from '../scene/dress.js';
import { PEOPLE } from './cast.js';
import { LEGENDS, SELF, unlocked } from './legends.js';
import { LEGEND_CLOTHES } from '../palette/legends.js';
const look = (o) => ({ ...LOOK, ...o });
const LOOKS = {
  jun: PEOPLE.jun.look,
  oda: PEOPLE.oda.look,
  mira: look({
    cloth: LEGEND_CLOTHES.mira.cloth,
    dark: LEGEND_CLOTHES.mira.dark,
    trim: LEGEND_CLOTHES.mira.trim,
    red: LEGEND_CLOTHES.mira.red,
    pants: LEGEND_CLOTHES.mira.pants,
    under: LEGEND_CLOTHES.mira.under,
    wrap: LEGEND_CLOTHES.mira.wrap,
    sash: LEGEND_CLOTHES.mira.sash,
    metal: LEGEND_CLOTHES.mira.metal,
    hair: LEGEND_CLOTHES.mira.hair,
    iris: LEGEND_CLOTHES.mira.iris,
    shoe: LEGEND_CLOTHES.mira.shoe,
  }),
  niemand: look({
    cloth: LEGEND_CLOTHES.niemand.cloth,
    dark: LEGEND_CLOTHES.niemand.dark,
    trim: LEGEND_CLOTHES.niemand.trim,
    red: LEGEND_CLOTHES.niemand.red,
    pants: LEGEND_CLOTHES.niemand.pants,
    under: LEGEND_CLOTHES.niemand.under,
    wrap: LEGEND_CLOTHES.niemand.wrap,
    sash: LEGEND_CLOTHES.niemand.sash,
    metal: LEGEND_CLOTHES.niemand.metal,
    hair: LEGEND_CLOTHES.niemand.hair,
    iris: LEGEND_CLOTHES.niemand.iris,
    shoe: LEGEND_CLOTHES.niemand.shoe,
  }),
  kiran: look({
    cloth: LEGEND_CLOTHES.kiran.cloth,
    dark: LEGEND_CLOTHES.kiran.dark,
    trim: LEGEND_CLOTHES.kiran.trim,
    red: LEGEND_CLOTHES.kiran.red,
    pants: LEGEND_CLOTHES.kiran.pants,
    under: LEGEND_CLOTHES.kiran.under,
    wrap: LEGEND_CLOTHES.kiran.wrap,
    sash: LEGEND_CLOTHES.kiran.sash,
    metal: LEGEND_CLOTHES.kiran.metal,
    hair: LEGEND_CLOTHES.kiran.hair,
    iris: LEGEND_CLOTHES.kiran.iris,
    shoe: LEGEND_CLOTHES.kiran.shoe,
  }),
  goran: look({
    cloth: LEGEND_CLOTHES.goran.cloth,
    dark: LEGEND_CLOTHES.goran.dark,
    trim: LEGEND_CLOTHES.goran.trim,
    red: LEGEND_CLOTHES.goran.red,
    pants: LEGEND_CLOTHES.goran.pants,
    under: LEGEND_CLOTHES.goran.under,
    wrap: LEGEND_CLOTHES.goran.wrap,
    sash: LEGEND_CLOTHES.goran.sash,
    metal: LEGEND_CLOTHES.goran.metal,
    hair: LEGEND_CLOTHES.goran.hair,
    iris: LEGEND_CLOTHES.goran.iris,
    shoe: LEGEND_CLOTHES.goran.shoe,
  }),
};
export const FORMS = Object.fromEntries(Object.entries(LEGENDS).map(([k, f]) => [k, { ...f, look: LOOKS[k] }]));
export { SELF, unlocked };
