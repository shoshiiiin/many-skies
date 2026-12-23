// Colours of trees, grass, sky and landscape (nature.js).
export const NATURE = {
  // Leaf card texture (tinted per instance)
  leaf: { mask: '#fff' },
  // Maples and pines
  tree: {
    bark: '#5d3b3a',
    mapleLeaves: ['#4f9a3c', '#63ab40', '#3f8a3e', '#7ab648', '#4a9446'],
    pineLeaves: ['#2f7048', '#3a7f49', '#28624a'],
  },
  // Grass haze
  grass: { haze: '#f4c3a6' },
  // Painted cumulus clouds, bottom to top, plus the fade-out mask
  cloud: {
    shade: '#86a8cf',
    body: '#bcd3ea',
    light: '#e9f2f9',
    crest: '#ffffff',
    fadeStart: 'rgba(0,0,0,0)',
    fadeEnd: '#000',
  },
  // Distant table mountains
  mountain: { rock: ['#a99478', '#9c8a74', '#b8a283'], top: '#5f9a4c' },
  // Paper kites above the town
  kite: { paper: ['#d8553f', '#e9a23b', '#2f7f86', '#f0e2c4', '#7c4a78'] },
};
