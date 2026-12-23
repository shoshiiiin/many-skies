// Colours of the runner game: kit, effects, water, lights, minimap, thief.
export const RUNNER = {
  // Base colour of uncoloured parts
  kit: { untinted: '#fff' },
  // Default dust particle
  dust: { fallback: '#f0d6b8' },
  // River reflection
  water: { sky: '#cfe6f0' },
  // Fog and daylight
  light: { fog: '#c3dfec', sun: '#fff0cf', sky: '#b4d6ff', ground: '#a89a86' },
  // Particle effects of the courier
  effect: {
    splash: '#fff6ea',
    stepDust: '#ecd0ae',
    gustPuff: '#ffffff',
    gustLeafDark: '#5fae3f',
    gustLeafLight: '#8cc653',
    glideStreak: '#fff3dd',
  },
  // Minimap
  minimap: {
    pine: '#2f7048',
    maple: '#4f9a3c',
    background: '#b09674',
    dotOutline: '#fff6e6',
    thiefDot: '#1d2130',
    heroDot: '#d8553f',
  },
  // Clothing and particles of the thief
  thief: {
    hair: '#1d2130',
    top: '#23293a',
    trim: '#f0ece4',
    pants: '#1d2130',
    wrap: '#f0ece4',
    shoe: '#e9a23b',
    sash: '#27405c',
    iris: '#d8553f',
    featherDark: '#1d2130',
    featherLight: '#f0ece4',
    smoke: '#ffffff',
  },
};
