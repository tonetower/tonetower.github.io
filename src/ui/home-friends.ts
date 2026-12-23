import type { nextPrize } from '../game/homecoming.ts';
import type { HomeFriend } from '../world/home-rewards.ts';
// What everybody at home has to say when they are visited, one line after the other

export const FRIEND_LINES: Record<HomeFriend, readonly string[]> = {
  sprout: [
    'The sprout pats its satchel. “Two leaves, two ears and a spare scarf. We are ready.”',
    '“When I listen very hard, my leaves stand up. I can’t help it.”',
    '“I was planted on the ground floor. Look how far we have come.”',
  ],
  goat: [
    'The goat looks up from a letter. “Your light came over the hill, and then I heard the words. Every tone was right.”',
    '“I write the wishes for the doors. What would you like on yours?”',
    '“An island of my own. The grass grows back overnight.”',
  ],
  monkey: [
    'The monkey bites into a peach. “It took me one afternoon to learn how to ride a cloud. Fine, one year.”',
    '“These peaches ripen every three thousand years. I came just in time.”',
    '“No rails, no tickets. The seats are a little damp.”',
  ],
  rooster: [
    'The rooster lifts the gong. “I wake the sun. Somebody has to, and it never says thank you.”',
    '“From up here I can hear everybody practising. You are getting better.”',
    '“I found the highest place in the house. It was not a competition, but I won.”',
  ],
  dog: [
    'The dog wags. “I held the lantern at the gate every evening, in case you came. And you came!”',
    '“I know everybody by their footsteps. Yours are the ones with the leaves.”',
    '“Is it time for a walk? It is always time for a walk.”',
  ],
  pig: [
    'The pig opens the basket. “Dumplings for the New Year. There were more of them this morning.”',
    '“In the old race I came last, because I stopped to eat. I would do it again.”',
    '“If you find a coin in your dumpling, it means luck. If you find two, I miscounted.”',
  ],
  rat: [
    'The rat ticks you off on a long list. “Sprout: present. Leaves: two. Very good.”',
    '“They still say I only won the race because I rode on the ox. It was teamwork.”',
    '“I wrote the guest list. Someone spilt tea on the last name.”',
  ],
  ox: [
    'The ox taps the drum. “I carried the rat across the river once. It still tells the story.”',
    '“Slowly is also a way of arriving.”',
    '“When I beat the drum, the lanterns swing in time. Watch.”',
  ],
  buffalo: [
    'The buffalo taps the drum. “I carried the rat across the river once. It still tells the story.”',
    '“Slowly is also a way of arriving.”',
    '“This is the driest place I have ever stood in. I miss the rice fields a little.”',
  ],
  tiger: [
    'The tiger clashes the cymbals, gently. “Was that too loud? I am practising being soft.”',
    '“The mark on my forehead says king. I am king of this tree at least.”',
    '“I was not afraid in the dark. I only held on to the rabbit so that it was not afraid.”',
  ],
  rabbit: [
    'The rabbit puts down the pestle. “I came all the way from the moon. It looks so small from here.”',
    '“I have been making the same rice cake for four thousand years. It is nearly ready.”',
    '“I crossed the river by jumping from stone to stone. The last stone was a log.”',
  ],
  cat: [
    'The cat stretches. “In other countries they invited a rabbit. I have decided not to mind.”',
    '“This tree is very good for napping. I have tested every branch.”',
    '“The rat says it forgot to wake me for the race. We are still talking about it.”',
  ],
  dragon: [
    'The dragon turns its pearl. “I could have flown ahead. But some village needed rain, so I stopped.”',
    '“One of my cousins was a koi once. It jumped.”',
    '“I counted all hundred floors from outside. My tail is still counting.”',
  ],
  snake: [
    'The snake lowers its flute. “I like this bridge. Everybody has to stop and listen.”',
    '“Four tones, five tones, six tones. To a flute they are all songs.”',
    '“I came the whole way without taking a single step.”',
  ],
  horse: [
    'The horse shakes its mane. “A thousand miles are nothing. Waiting at a gate is hard.”',
    '“I heard your train long before I saw it. You were saying the words so well.”',
    '“The flag is for the next race. Same river, same friends.”',
  ],
  nian: [
    'The Nian holds up its lantern. “You gave me this. I have not been afraid since.”',
    '“I am sorry about the doors. You opened them so suddenly.”',
    '“Nian means year. So when I come home, a new one can begin.”',
  ],
};
// The sprout knows who would like to move in next.
const PLACES = {
  tone: 'at the top of Tone Tower',
  spelling: 'at the end of Skyrail without tones',
  full: 'at the end of Skyrail with tones',
};
export const sproutLine = (next: ReturnType<typeof nextPrize>) =>
  next
    ? `“The ${next.guest} would love to live here. It is waiting ${PLACES[next.way]}, on ${next.level[0].toUpperCase() + next.level.slice(1)}.”`
    : '“Everybody is home. Even the New Year!”';
// The animal whose year it is gets the first word.
export const hostLine = (host: string) =>
  `The ${host} waves from the best seat in the sky. “This is my year, and you were the one who found me.”`;
export const isHomeFriend = (name: string): name is HomeFriend => name in FRIEND_LINES;
