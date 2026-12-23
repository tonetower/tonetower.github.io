// Shared colours for the interface parts of a scene and for the hearts.
export const P = {
  night: '#151e35',
  mist: '#91a6b4',
  stone: '#6d7f8b',
  shade: '#46546b',
  deep: '#2d354f',
  grass: '#497969',
  leaf: '#a4c784',
  cream: '#ffe3ac',
  gold: '#e6ae62',
  wood: '#8c574e',
  brick: '#c38363',
  red: '#e88d83',
  water: '#478e91',
  teal: '#7bc4b0',
  glass: '#c6e5c9',
  dark: '#151e32',
};

// The line around everybody who lives here
export const INK = '#1b2140';

// Lacquer, brass, roof tiles and pine: the materials everything in the sky is built from.
export const M = {
  ink: '#151b36',
  red: '#b84a42',
  redLight: '#e07a5f',
  redDark: '#7d2f3a',
  gold: '#e9b25e',
  goldLight: '#fff0b8',
  goldDark: '#a56a3c',
  tile: '#3f97a0',
  tileLight: '#8fdcc8',
  tileDark: '#27607a',
  tileShade: '#1c4160',
  pine: '#3f7a66',
  pineLight: '#86bd84',
  pineDark: '#28524f',
  plank: '#a5694f',
  plankLight: '#e6ae62',
  plankDark: '#7d4a44',
  stone: '#8f98b4',
  stoneLight: '#c9d0de',
  stoneDark: '#5c6488',
  paper: '#ffcd86',
  paperLight: '#fff0c4',
  flame: '#ffab58',
};
export type Materials = typeof M;
// Close to heaven the roofs are golden and the stone is white jade.
const HEAVENLY: Materials = {
  ...M,
  tile: '#dd9f45',
  tileLight: '#ffe7a6',
  tileDark: '#b5713a',
  tileShade: '#7c4636',
  gold: '#ffd27a',
  stone: '#bcd6d6',
  stoneLight: '#f6fffb',
  stoneDark: '#86a9b6',
};
const FIRST_HEAVENLY = 4;
export const materialsOf = (district: number) => (district >= FIRST_HEAVENLY ? HEAVENLY : M);
// Clouds of five colours, the old sign that heaven is near
const AUSPICIOUS = ['#f7b3c4', '#ffd79a', '#a6e0cc', '#a9cdf6', '#d0b6f2'];
export const cloudTint = (district: number, seed: number) =>
  district >= FIRST_HEAVENLY ? AUSPICIOUS[seed % AUSPICIOUS.length] : null;

// The painted beams change colour from district to district: base, light and dark.
// The last one belongs to Skyrail, which goes further than the tower.
export const ACCENTS = [
  ['#4f9d8f', '#8fd3bd', '#2b6470'],
  ['#4c7fae', '#94c3dd', '#2b4f7c'],
  ['#c0564b', '#f09a7c', '#7c303c'],
  ['#7f79c0', '#bcb6ea', '#4a467f'],
  ['#d1923f', '#ffd98c', '#85542f'],
  ['#4a62b8', '#a9c4ff', '#2b356f'],
];
