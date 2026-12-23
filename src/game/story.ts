import type { Challenge, GuestName } from '../types.ts';
// Everything the games say about the New Year that is late. The pictures tell the rest.

const LISTED = 3;
const theGuest = (guest: GuestName) => 'the ' + guest;
// "The goat", "The goat and the monkey" or "The goat, the monkey and 4 more"
export function guestList(guests: readonly GuestName[]) {
  const names = guests.map(theGuest);
  const shown = names.length > LISTED ? names.slice(0, LISTED - 1) : names;
  const rest = names.length - shown.length;
  const last = rest ? rest + ' more' : (shown.length > 1 && shown.pop()) || '';
  const list = shown.join(', ') + (last && ' and ' + last);
  return list && list[0].toUpperCase() + list.slice(1);
}

export const STOPS: Record<Challenge, Record<number, string>> = {
  tone: {
    20: 'The lanterns only burn for words that are said in the right tone.',
    40: 'Something behind the wrong doors is humming a New Year song.',
    60: 'The beast behind the doors is called Nian. In Chinese that is also the word for year.',
    80: 'The Nian only roars when it is startled. Perhaps nobody ever brought it a lantern.',
  },
  tide: {
    20: 'The guest list has twelve names, but the last one is smudged.',
    40: 'It must be the animal whose year this is. Without it the New Year can’t begin.',
    60: 'Far below, a koi is following the train, just in case.',
    80: 'Long ago the twelve swam across a river to the gate of heaven. It can’t be far.',
    100: 'This is the river from the old tale. One guest is still missing.',
  },
};

export const endingOf = (world: Challenge, host: GuestName) =>
  world === 'tone'
    ? {
        title: 'The New Year has begun.',
        text: 'The Nian was never angry, only afraid of the dark. Now it carries your lantern.',
      }
    : {
        title: 'All twelve are here.',
        text: `The ${host} was waiting at the last gate all along. Happy New Year!`,
      };

// Three pictures before the first run
export const OPENING = [
  'Every year twelve animals race to the gate of heaven. When they arrive, the New Year begins.',
  'This year the lanterns went out. Nobody can find the way, and the New Year is late.',
  'A lantern only lights up for a word in its right tone. You have good ears, so off you go.',
];
