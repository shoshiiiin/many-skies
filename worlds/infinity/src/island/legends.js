// The legends you can turn into with shadow change. Each has four fixed abilities and gifts of its own.
/** from: the step or rift after which the legend becomes available. */
export const LEGENDS = {
  jun: {
    house: 'blitz',
    bar: ['schritt', 'hand', 'feuer', 'gewitter'],
    gifts: ['glutauge', 'leicht'],
    size: 1.05,
    hair: 'kurz',
    gear: 'nichts',
    from: { step: 'probe' },
  },
  oda: {
    house: 'wind',
    bar: ['spiegel', 'aufwind', 'bluete', 'hand'],
    gifts: ['schwinge', 'glutauge'],
    size: 1.07,
    hair: 'dutt',
    gear: 'nadeln',
    from: { step: 'faden' },
  },
  mira: {
    house: 'glut',
    bar: ['schwarzfeuer', 'fessel', 'feuer', 'phase'],
    gifts: ['glutauge', 'finster'],
    size: 1.02,
    hair: 'lang',
    gear: 'falter',
    from: { rift: 'wiese' },
  },
  niemand: {
    house: 'mond',
    bar: ['phase', 'zug', 'stoss', 'anker'],
    gifts: ['schwere', 'haut'],
    size: 1.1,
    hair: 'kurz',
    gear: 'maske',
    from: { rift: 'bambus' },
  },
  kiran: {
    house: 'blitz',
    bar: ['anker', 'schritt', 'kugel', 'gewitter'],
    gifts: ['leicht', 'ruecken'],
    size: 1.08,
    hair: 'wind',
    gear: 'brille',
    from: { rift: 'pfeiler' },
  },
  goran: {
    house: 'wurzel',
    bar: ['stern', 'ahne', 'stoss', 'wall'],
    gifts: ['rinde', 'schwere'],
    size: 1.2,
    hair: 'wild',
    gear: 'hoerner',
    from: { rift: 'tore' },
  },
};
export const SELF = 'selbst';
export const unlocked = (state) => [SELF, ...Object.keys(LEGENDS).filter((k) => state.forms.includes(k))];
