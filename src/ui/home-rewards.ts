import type { Challenge, Difficulty, HomeRewards, Progress } from '../types.ts';

export const homeDifficulties: readonly Difficulty[] = ['easy', 'normal', 'hard', 'extreme'];
export const rewardNames: Record<Challenge, Record<Difficulty, string>> = {
  tone: {
    easy: 'Moon rabbit',
    normal: 'Rooftop cat',
    hard: 'Little Nian',
    extreme: 'Jade dragon',
  },
  tide: {
    easy: 'Red panda conductor',
    normal: 'Crane stationmaster',
    hard: 'Cloud monkey',
    extreme: 'Great koi',
  },
};

// Rewards are a projection of validated saves, including wins earned before rewards existed.
// A win on one difficulty never awards another difficulty's decoration.
export function homeRewards(progress: Progress): HomeRewards {
  const earned = (world: Challenge, difficulty: Difficulty) =>
    world === 'tone'
      ? progress.records.tone[difficulty]?.wins > 0
      : Object.values(progress.records.tide).some((records) => records[difficulty]?.wins > 0);
  const forWorld = (world: Challenge): Record<Difficulty, boolean> => ({
    easy: earned(world, 'easy'),
    normal: earned(world, 'normal'),
    hard: earned(world, 'hard'),
    extreme: earned(world, 'extreme'),
  });
  return { tone: forWorld('tone'), tide: forWorld('tide') };
}

// What each friend is for, as the name of their button, and what they have to say.
export const friendGreetings: Record<Challenge, Record<Difficulty, string>> = {
  tone: {
    easy: 'Visit the moon rabbit',
    normal: 'Pet the rooftop cat',
    hard: 'Greet the little Nian',
    extreme: 'Wake the jade dragon',
  },
  tide: {
    easy: 'Wave to the conductor',
    normal: 'Greet the stationmaster',
    hard: 'Talk to the cloud monkey',
    extreme: 'Call the great koi',
  },
};
export const friendDialogue: Record<string, readonly string[]> = {
  'tone-easy': [
    'The moon rabbit rests its pestle. “You lit the whole tower on Easy. I saw it from the moon and packed my mortar.”',
    '“I have been making the same mooncake for four thousand years. It is nearly ready.”',
    '“Down here the moon looks so small. Was I really living on that?”',
  ],
  'tone-normal': [
    'The rooftop cat stretches and purrs. “I moved in after you cleared Normal Tower. The roof was included, yes?”',
    '“There is a tiny moon inside every locked door. I checked exactly one.”',
    '“I patrol both ends of this roof. Neither end has offered me dinner.”',
  ],
  'tone-hard': [
    'The little Nian hides behind its paws. “You cleared Hard Tower. I promise to stop jumping out of doors. Mostly.”',
    '“I only ever pounce on wrong answers. It is a very precise profession.”',
    '“Firecrackers used to scare me. Now I ask for an encore.”',
  ],
  'tone-extreme': [
    'The jade dragon opens one eye. “You cleared Extreme Tower. I was looking for something tall enough to hold on to.”',
    '“I counted all hundred floors on the way up. My tail is still counting.”',
  ],
  'tide-easy': [
    'The conductor waves a green flag. “You reached the last station on Easy. All aboard for whatever comes next!”',
    '“The tail is not part of the uniform. The tail was here first.”',
  ],
  'tide-normal': [
    'The stationmaster takes a bow. “Normal Skyrail, cleared, and only slightly late.”',
    '“I stand on one leg so that the other can rest. They have a timetable.”',
    '“The last train carried three clouds in a coat. Suspiciously punctual.”',
  ],
  'tide-hard': [
    'The cloud monkey twirls a staff. “You cleared Hard Skyrail? I learnt to ride a cloud in one afternoon. Fine, in one year.”',
    '“No rails and no tickets. The seats are a little damp.”',
  ],
  'tide-extreme': [
    'The great koi blows a bubble. “Extreme Skyrail, cleared. My back thanks you.”',
    '“A koi that leaps the Dragon Gate becomes a dragon. I tried it for an evening. The whiskers itch.”',
  ],
};
