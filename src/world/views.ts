import { clamp, gradient } from './paint.ts';
// The colours of the sky.

export interface View {
  sky: readonly string[];
  ridges: readonly string[];
  mist: string;
  rim: string;
  halo: string;
  night: string;
  dusk: number;
}
// Dusk, rain, deep night, above the clouds, first light and the river of stars:
// one view for every twenty steps.
const VIEWS: readonly View[] = [
  {
    sky: ['#1d2745', '#2a3659', '#43466f', '#6f5a7e', '#b27a80', '#e9ab84'],
    ridges: ['#6d5f84', '#4b4c74', '#333f60', '#243150'],
    mist: '#c98c86',
    rim: '#e9ab84',
    halo: '#b0688c',
    night: '#121a36',
    dusk: 0.47,
  },
  {
    sky: ['#152238', '#1a3044', '#24464f', '#3a6664', '#5f8f82'],
    ridges: ['#3f6e6d', '#2f585d', '#22444f', '#183340'],
    mist: '#6d9d90',
    rim: '#8fc0ac',
    halo: '#5fa892',
    night: '#0c1c2e',
    dusk: 0.49,
  },
  {
    sky: ['#14162e', '#1d1b3d', '#30234a', '#4b2f54', '#74455a'],
    ridges: ['#4d3357', '#3a2a4e', '#292243', '#1c1a35'],
    mist: '#7c4a5c',
    rim: '#d08a62',
    halo: '#a14a70',
    night: '#120f28',
    dusk: 0.51,
  },
  {
    sky: ['#121a35', '#1a2850', '#274070', '#456799', '#7d9fbe'],
    ridges: ['#5d7ea8', '#415f8d', '#2d466f', '#1f3052'],
    mist: '#a9c4d2',
    rim: '#cfe2e2',
    halo: '#6d9ce0',
    night: '#0e1732',
    dusk: 0.47,
  },
  {
    sky: ['#12112c', '#1f1b45', '#3a2860', '#71406f', '#c36f74', '#ffbe88'],
    ridges: ['#96597a', '#6c4470', '#473460', '#2c274c'],
    mist: '#f0a184',
    rim: '#ffd0a0',
    halo: '#c8558e',
    night: '#15112f',
    dusk: 0.45,
  },
  {
    sky: ['#0b0f2c', '#121a48', '#1f2f72', '#37509b', '#6278c0', '#a9a4dc'],
    ridges: ['#5a6cae', '#3f4d8c', '#2b356b', '#1b2250'],
    mist: '#a3a4dc',
    rim: '#dfe4ff',
    halo: '#6f8cf0',
    night: '#0c1130',
    dusk: 0.47,
  },
];
export const viewOf = (district: number) => VIEWS[clamp(Math.floor(district), 0, VIEWS.length - 1)];
export const skyColor = (district: number, y: number) => gradient(viewOf(district).sky, y / 176);
export const RAIN = 1;
export const RIVER = 5;
export const SEA_TOP = 188;
