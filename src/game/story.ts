import type { Challenge, ZodiacAnimal } from '../types.ts';
// Everything the games say about the New Year that is late. The pictures tell the rest.

const SHOWN = 3;
// "The goat", "The goat and the monkey" or "The goat, the monkey and 4 more"
export function listed(things: readonly string[]) {
  const shown = things.length > SHOWN ? things.slice(0, SHOWN - 1) : things.slice();
  const rest = things.length - shown.length;
  const last = rest ? rest + ' more' : shown.length > 1 ? shown.pop() : '';
  return shown.join(', ') + (last && ' and ' + last);
}

// At every stop the two newest guests talk, and what the sprout says to that is the button that
// leads on. Two animals that follow each other in the zodiac always arrive together, so there is
// one talk for each animal and the one after it. The years take turns in who comes when.
export type Talk = readonly [first: string, second: string, sprout: string];
export const TALKS: Record<Challenge, Record<ZodiacAnimal, Talk>> = {
  tone: {
    rat: ['I was here first.', 'You were on my head.', 'No riding the guests!'],
    ox: ['Are you scared of the Nian?', 'Me? No. Hold my paw.', 'I’ll hold the other one!'],
    tiger: ['You look tasty. I mean, nice.', 'I heard that.', 'Dinner is at the top!'],
    rabbit: ['You’re a dragon. Fly us up!', 'I’m scared of heights.', 'The long way, then!'],
    dragon: ['Is my beard on fire?', 'Only a little.', 'Now we can see better!'],
    snake: ['How do you climb with hooves?', 'How do you climb at all?', 'Very slowly, I see!'],
    horse: ['Who ate my lantern?', 'It needed salt.', 'Hide the other lanterns!'],
    goat: ['Are we there yet?', 'You ask that on every floor.', 'Almost there! Sort of.'],
    monkey: ['Do those wings work?', 'They’re decorative.', 'So are my leaves!'],
    rooster: ['COCK-A-DOODLE-DOO!', 'It’s the middle of the night.', 'Well, now we’re all up!'],
    dog: ['Someone dug up a flowerpot.', 'Your nose is dirty.', 'That was my cousin!'],
    pig: ['Do I smell dumplings?', 'No. Stop sniffing my bag.', 'We share at the top!'],
  },
  tide: {
    rat: ['Can I ride on your back?', 'Not again.', 'We have seats, you know!'],
    ox: ['The rat still owes me a ride.', 'Shall I have a word?', 'No eating the guests!'],
    tiger: ['This is the quiet car.', 'You roared that.', 'Shh… off we go!'],
    rabbit: ['Why the train? You can fly.', 'I get airsick.', 'Window seat, coming up!'],
    dragon: ['Sorry about my long tail.', 'I am only tail.', 'Mind the tails!'],
    snake: ['I can’t find my shoes.', 'You have no feet.', 'Case closed. All aboard!'],
    horse: ['I’m faster than this train.', 'Then why are you on it?', 'For the snacks! Let’s go!'],
    goat: ['I ate my ticket.', 'That was my ticket.', 'Nobody eats the train!'],
    monkey: ['Can I drive?', 'Can I honk?', 'You can both sit down!'],
    rooster: ['I overslept. Tell no one.', 'I told everyone.', 'Next stop: alarm clocks!'],
    dog: ['I saved you a seat.', 'I need two.', 'Everybody squeeze in!'],
    pig: ['Is there a dinner wagon?', 'There was.', 'That was for twelve!'],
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
