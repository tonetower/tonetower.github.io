import type { Challenge } from '../types.ts';
import type { Talk } from './talks.ts';
// Everything the games say about the New Year that is late. The pictures tell the rest.

const SHOWN = 3;
// "The goat", "The goat and the monkey" or "The goat, the monkey and 4 more"
export function listed(things: readonly string[]) {
  const shown = things.length > SHOWN ? things.slice(0, SHOWN - 1) : things.slice();
  const rest = things.length - shown.length;
  const last = rest ? rest + ' more' : shown.length > 1 ? shown.pop() : '';
  return shown.join(', ') + (last && ' and ' + last);
}

// The story goes on from stop to stop: who hides behind the wrong doors, and who still has to get
// on. The animals change with the year, so these lines suit all of them.
export const STORIES: Record<Challenge, readonly (readonly Talk[])[]> = {
  tone: [
    [
      ['We saw your light from below.', 'It’s the only one left.', 'Then let’s light more.'],
      ['Did you hear that humming?', 'From the wrong door.', 'It sounded sad.'],
      ['The Nian roars at everyone.', 'Even at its own shadow.', 'I think it’s scared.'],
      ['Why would a Nian be afraid?', 'It’s very dark up here.', 'Then it needs a lantern.'],
    ],
    [
      ['Why did the lanterns go out?', 'Nobody said the words.', 'Then I’ll say them.'],
      ['I can see my house from here.', 'All its windows are dark.'],
      ['No more stairs from here.', 'Only open sky.', 'The lanterns will carry us.'],
      ['Look, lights in the valley!', 'They’re waiting for us.'],
    ],
    [
      ['Is it New Year yet?', 'Not without the lanterns.', 'I’m working on it.'],
      ['Nian is the word for year.', 'And for the monster.', 'What if they’re the same?'],
      ['If the Nian is the New Year…', 'Then we chased it away.', 'Then we bring it back.'],
      ['What will you say to it?', 'Nobody ever talked to it.', 'Happy New Year, I think.'],
    ],
  ],
  tide: [
    [
      ['Is this the last train home?', 'The last before New Year.', 'There’s room for everyone.'],
      ['Who else is out there?', 'Twelve were invited.', 'Then we stop for twelve.'],
      ['A koi is following the train.', 'It catches whoever falls.'],
      ['I can hear the river.', 'The river up in the sky?', 'Then heaven can’t be far.'],
      ['Ten of us are here.', 'Someone waits at the gate.'],
    ],
    [
      ['We always race to the gate.', 'This year it’s too dark.', 'So we ride together.'],
      ['There was no bridge here.', 'The sprout said a word.', 'In the right tone.'],
      ['I never saw these clouds.', 'We always ran too fast.'],
      ['Who comes first this year?', 'Nobody. We arrive together.'],
      ['Is that the gate up there?', 'It’s still dark.', 'Not when we get there.'],
    ],
    [
      ['Why did you come for us?', 'It’s far for a small sprout.', 'No New Year, no spring.'],
      ['It’s still winter down there.', 'No leaf on any tree.', 'Except my two.'],
      ['Did the New Year forget us?', 'Maybe it lost the way.', 'Then we leave a light on.'],
      ['You look tired, little one.', 'Rest. We’ll watch the track.', 'Wake me at the gate.'],
      ['What happens at the gate?', 'Twelve go in. Spring comes.', 'I’ve waited all winter.'],
    ],
  ],
};

export const ENDINGS: Record<Challenge, { title: string; text: string }> = {
  tone: { title: 'The New Year has begun.', text: 'It was only afraid of the dark.' },
  tide: { title: 'All twelve are here.', text: 'Happy New Year! Spring is here.' },
};

// What a lost run ends with. The lines take turns from run to run, and a new best has its own.
// Higher up the answers are lanterns, so {door} is whatever was picked.
export const LOST: Record<Challenge, { lines: readonly string[]; best: string }> = {
  tone: {
    lines: [
      'The Nian says it was the other {door}.',
      'The New Year waited this long. It can wait one more run.',
      'The lanterns stay on for you.',
      'Wrong {door}. The Nian was glad about the visit.',
    ],
    best: 'You can see the whole valley from here.',
  },
  tide: {
    lines: [
      'The koi caught you. It always does.',
      'Next train leaves right away.',
      'The animals saved your seat.',
      'Spring is late, but it’s on its way.',
    ],
    best: 'The train has never been this far.',
  },
};

// Three pictures for each game behind the Story button. Both games happen in the same late New Year:
// in Tone Tower the lights have gone out, and in Skyrail the bridges.
interface Opening {
  title: string;
  pictures: readonly string[];
  // The last button
  start: string;
}
export const OPENINGS: Record<Challenge, Opening> = {
  tone: {
    title: 'The New Year is late',
    pictures: [
      'Every year twelve animals race to the gate of heaven. When they arrive, the New Year begins.',
      'This year the lanterns went out. Nobody can find the way, and the New Year is late.',
      'A lantern only lights up for a word in its right tone. You have good ears, so off you go.',
    ],
    start: 'Off we go',
  },
  tide: {
    title: 'The last train',
    pictures: [
      'Winter won’t end. Spring only comes once the twelve animals of the New Year reach the gate of heaven.',
      'The bridges in the sky are made of words, but nobody says them any more. Now everybody is stranded.',
      'So a small sprout starts the last train. Type each word you hear to build a bridge, and leave nobody behind.',
    ],
    start: 'All aboard',
  },
};
