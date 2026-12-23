import type { Challenge, ZodiacAnimal } from '../types.ts';
// At a stop the two newest guests talk, and sometimes the sprout joins in. Two animals that
// follow each other in the zodiac always arrive together, so every animal has talks with the one
// after it: one for each game and some for both. The years take turns in who comes when.

export type Talk = readonly [first: string, second: string, sprout?: string];
interface Talks extends Record<Challenge, Talk> {
  both: readonly Talk[];
}
export const TALKS: Record<ZodiacAnimal, Talks> = {
  rat: {
    tone: ['I was here first.', 'You were on my head.'],
    tide: ['Can I ride on your back?', 'Not again.', 'There are seats.'],
    both: [
      ['I won the race, you know.', 'I carried you.'],
      ['You almost sat on me.', 'Almost?', 'Let’s count the guests.'],
      ['How do I look?', 'Small.', 'Festive. You look festive.'],
      ['I know a shortcut.', 'It is always my back.', 'We take the long way.'],
    ],
  },
  ox: {
    tone: ['Are you scared of the Nian?', 'Me? No. Hold my paw.', 'I’ll hold the other one.'],
    tide: ['The rat still owes me a ride.', 'Shall I have a word?', 'Please don’t eat anyone.'],
    both: [
      ['I’m a vegetarian.', 'Nobody is perfect.', 'I’m a vegetable. Hello.'],
      ['Why are you staring at me?', 'I skipped lunch.', 'Quick, have a dumpling.'],
      ['Red makes me nervous.', 'Everything here is red.', 'Then close your eyes.'],
      ['Do I smell like grass?', 'You smell like lunch.'],
    ],
  },
  tiger: {
    tone: ['You look tasty. I mean, nice.', 'I heard that.'],
    tide: ['This is the quiet car.', 'You roared that.'],
    both: [
      ['I’m the king of animals.', 'Of which animals?'],
      ['Why do you sit so far away?', 'Habit.', 'Good habit.'],
      ['Nobody laughs at my stripes.', 'Nobody was laughing.', 'I was, a little.'],
      ['Is that real fur?', 'Is yours?', 'Mine is leaves.'],
    ],
  },
  rabbit: {
    tone: ['You’re a dragon. Fly us up!', 'I’m scared of heights.', 'So am I, to be honest.'],
    tide: ['Why the train? You can fly.', 'I get airsick.'],
    both: [
      ['You’re not even real.', 'Then who ate your snack?'],
      ['Do you really breathe fire?', 'Only after chili.', 'Cancel the chili.'],
      ['How old are you?', 'Four thousand, give or take.', 'You look three thousand.'],
      ['Is it hard to be a legend?', 'The beard takes time.'],
    ],
  },
  dragon: {
    tone: ['Is my beard on fire?', 'Only a little.', 'Finally, some light.'],
    tide: ['Sorry about my long tail.', 'I am only tail.'],
    both: [
      ['I brought the rain.', 'Nobody asked for rain.', 'I did. I’m a plant.'],
      ['We look alike, don’t we?', 'You have legs.'],
      ['I guard a magic pearl.', 'Where is it?', 'Oh no.'],
      ['People dance under me.', 'People run from me.', 'I would dance with you.'],
    ],
  },
  snake: {
    tone: ['How do you climb with hooves?', 'How do you climb at all?'],
    tide: ['I can’t find my shoes.', 'You have no feet.'],
    both: [
      ['I hid on your hoof last time.', 'I still have nightmares.', 'That was twelve years ago.'],
      ['Shake hands?', 'With what?', 'Just nod, you two.'],
      ['Does this coat suit me?', 'It’s all neck.'],
      ['I shed my skin for New Year.', 'I got a haircut.', 'Both very festive.'],
    ],
  },
  horse: {
    tone: ['Who ate my lantern?', 'It needed salt.', 'Hide the other lanterns.'],
    tide: ['I’m faster than this train.', 'Then why are you on it?'],
    both: [
      ['No jokes about my face.', 'That would take too long.'],
      ['Is that my scarf?', 'It was.', 'Stay away from my leaves.'],
      ['I was born to run.', 'I was born to chew.', 'I was born in a pot.'],
      ['I ran all the way here.', 'I fell all the way here.', 'Same, roughly.'],
    ],
  },
  goat: {
    tone: ['Are we there yet?', 'You ask that on every floor.'],
    tide: ['I ate my ticket.', 'That was my ticket.'],
    both: [
      ['I’m a very calm animal.', 'Boo!', 'Not that calm.'],
      ['Grass is underrated.', 'So are bananas.', 'I’m standing right here.'],
      ['Who tied a bow on my horns?', 'Not me.', 'It suits you, though.'],
      ['I can climb anything.', 'I can climb you.'],
    ],
  },
  monkey: {
    tone: ['Do those wings work?', 'They’re decorative.', 'So are my leaves.'],
    tide: ['Can I drive?', 'Can I honk?', 'No, and no.'],
    both: [
      ['I know a good joke.', 'We know.'],
      ['What’s that on your head?', 'What’s that on yours?', 'Mine grows.'],
      ['I fixed the clock.', 'I am the clock.'],
      ['Watch this!', 'No.', 'I’m watching.'],
    ],
  },
  rooster: {
    tone: ['Good morning!', 'It’s the middle of the night.', 'It’s morning somewhere.'],
    tide: ['I overslept. Tell no one.', 'I told everyone.'],
    both: [
      ['Nice ball up there.', 'Where?!', 'That’s the moon.'],
      ['Who barks at the moon?', 'Who yells at the sun?'],
      ['You’re wagging.', 'I’m not.', 'You are, though.'],
      ['Did I wake you?', 'You woke the whole street.'],
    ],
  },
  dog: {
    tone: ['Someone dug up a flowerpot.', 'Your nose is dirty.', 'That was my cousin.'],
    tide: ['I saved you a seat.', 'I need two.'],
    both: [
      ['Someone’s at the door!', 'That’s us.'],
      ['Who’s a good dog?', 'Is this a trick question?', 'It’s you.'],
      ['I buried the snacks.', 'Where?!', 'Not in my pot, I hope.'],
      ['Did you bring a present?', 'I brought my appetite.'],
    ],
  },
  pig: {
    tone: ['Do I smell dumplings?', 'No. Stop sniffing my bag.', 'I smell them too.'],
    tide: ['Is there a dinner wagon?', 'There was.'],
    both: [
      ['I was last in every race.', 'I was first in every race.', 'Nobody ever asked me.'],
      ['I only slept for a minute.', 'That was on Monday.'],
      ['I’m on a diet.', 'Since when?', 'Since the bowl was empty.'],
      ['Is there more?', 'You’re holding two bowls.', 'That’s a yes.'],
    ],
  },
};

// The other way round in Skyrail, so that nobody hears the same in both games on one evening
export const talksOf = (animal: ZodiacAnimal, world: Challenge): readonly Talk[] => [
  TALKS[animal][world],
  ...(world === 'tone' ? TALKS[animal].both : TALKS[animal].both.toReversed()),
];
