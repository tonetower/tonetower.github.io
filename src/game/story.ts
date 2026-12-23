import type { Challenge } from '../types.ts';
// Everything the games say about the New Year that is late. The pictures tell the rest.

const SHOWN = 3;
// "The goat", "The goat and the monkey" or "The goat, the monkey and 4 more"
export function listed(things: readonly string[]) {
  const shown = things.length > SHOWN ? things.slice(0, SHOWN - 1) : things.slice();
  const rest = things.length - shown.length;
  const last = rest ? rest + ' more' : shown.length > 1 ? shown.pop() : '';
  return shown.join(', ') + (last && ' and ' + last);
}

// At every stop the newest guest says one thing.
export const STOPS: Record<Challenge, Record<number, string>> = {
  tone: {
    20: '“I saw your light from far away. Keep going!”',
    40: '“Did you hear that? Someone behind the doors is humming.”',
    60: '“The stairs end here. From now on you take a lantern.”',
    80: '“The Nian isn’t angry. I think it’s afraid of the dark.”',
  },
  tide: {
    20: '“Is this the last train home? Then I’m just in time.”',
    40: '“Twelve of us were invited. Who is still missing?”',
    60: '“A koi has been following us. How kind.”',
    80: '“I can hear the Heavenly River already!”',
    100: '“Look, the magpies are building the bridges for us.”',
  },
};

export const ENDINGS: Record<Challenge, { title: string; text: string }> = {
  tone: { title: 'The New Year has begun.', text: 'It was only afraid of the dark.' },
  tide: { title: 'All twelve are here.', text: 'Happy New Year!' },
};

// Three pictures behind the Story button
export const OPENING = [
  'Every year twelve animals race to the gate of heaven. When they arrive, the New Year begins.',
  'This year the lanterns went out. Nobody can find the way, and the New Year is late.',
  'A lantern only lights up for a word in its right tone. You have good ears, so off you go.',
];
