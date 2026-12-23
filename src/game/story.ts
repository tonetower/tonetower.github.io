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

// At every stop the two newest guests exchange a few words, and the sprout calls to go on.
// The animals change with the year, so the lines suit all of them.
export const STOPS: Record<Challenge, Record<number, readonly [string, string]>> = {
  tone: {
    20: ['We could see your light!', 'Go on, light the way!'],
    40: ['Did you hear humming?', 'It came from the doors…'],
    60: ['No more stairs? Now what?', 'Now we go by lantern!'],
    80: ['Is the Nian angry with us?', 'It’s afraid of the dark.'],
  },
  tide: {
    20: ['Is this the last train home?', 'It is! Quick, sit next to me.'],
    40: ['Twelve of us were invited.', 'So who is still missing?'],
    60: ['There’s a koi following us.', 'It catches us when we fall!'],
    80: ['I can hear the Heavenly River!', 'Sorry, that was my stomach.'],
    100: ['The magpies are building bridges!', 'They learned it from the sprout.'],
  },
};
export const GO_ON: Record<Challenge, string> = { tone: 'Up we go!', tide: 'All aboard!' };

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
