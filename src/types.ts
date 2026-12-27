// Shared contracts. External JSON is validated before it enters these interfaces.
export type Tone = number | string;
export type Challenge = 'tone' | 'tide';
export type SpellingFocus = 'initials' | 'finals' | 'full';
export type Forms = Record<string, string>;
export interface Syllable {
  text?: string;
  forms?: Forms;
  transcription: string;
  tone: Tone;
  dictionaryTone?: Tone;
  toneEligible?: boolean;
}
interface DictionarySource {
  name: string;
  url?: string;
  license?: string;
  licenseUrl?: string;
  attribution?: string;
  [key: string]: unknown;
}
export type HskLevel = '1' | '2' | '3' | '4' | '5' | '6' | '7-9';
export interface HskSource {
  scheme: 'hsk-3.0';
  edition: string;
  attribution: string;
  url: string;
  downloadUrl: string;
  snapshotSha256: string;
  snapshotDate: string;
  license: string;
  licenseUrl: string;
}
interface HskMembership {
  level: HskLevel;
  sourceRows: number[];
  match: 'form-and-pinyin';
}
export type VocabularyTier = 'easy' | 'normal' | 'hard';

export interface Entry {
  id: string;
  forms: Forms;
  gloss: string;
  fullGloss?: string;
  dictionarySource?: DictionarySource;
  glossSource?: unknown;
  practiceTier?: VocabularyTier;
  metadata?: Record<string, unknown> & { hsk?: HskMembership };
}
export interface Pronunciation {
  id: string;
  entryId: string;
  syllables: Syllable[];
  forms?: Forms;
  kind?: string;
  phonetics?: {
    basis: 'transcription';
    syllableCount: number;
    tonePattern: Tone[];
    syllables: { base: string; initial: string; final: string; coda: string; checked?: boolean }[];
  };
}
export interface Recording {
  id: string;
  pronunciationId: string;
  audio: string;
  realizedTones: Tone[];
  recordedJyutping?: string[];
  alternateJyutping?: string[][];
  toneTargets?: number[];
  referenceOnly?: boolean;
  source?: string;
  author?: string;
  license?: string;
  licenseUrl?: string;
  conversion?: string;
  synthetic?: boolean;
  speakerId?: string;
  speakerEvidence?: { name: string; source: string; basis: 'explicit-speaker-credit' };
  toneEvidence?: { status: 'assumed' | 'reviewed' | 'corrected'; basis: string };
}
export interface ToneReference {
  tone: Tone;
  recordingId: string;
  targetIndex: number;
}
interface Availability {
  ready: boolean;
  mode?: 'beta' | 'reviewed';
  missing?: string[];
  [key: string]: unknown;
}
export interface Catalog {
  version: 2;
  language: string;
  transcriptionSystem: string;
  entries: Entry[];
  pronunciations: Pronunciation[];
  recordings: Recording[];
  references: ToneReference[];
  hskSource?: HskSource;
  availability?: Availability;
}
export interface ExerciseRow {
  metadata?: Entry['metadata'];
  realizedTones?: Tone[];
  toneEvidence?: Recording['toneEvidence'];
  speakerId?: string;
  id: string;
  text: string;
  syllables: Syllable[];
  audio: string;
  gloss?: string;
  forms?: Forms;
  transcription?: string;
  alternateJyutping?: string[][];
  practiceTier?: VocabularyTier;
  wordId?: string;
  pronunciationId?: string;
  anchor?: boolean;
  tone?: Tone;
  targetIndex?: number;
  assisted?: boolean;
  author?: string;
  source?: string;
  license?: string;
  licenseUrl?: string;
  conversion?: string;
}
export interface ToneDefinition {
  value: Tone;
  label: string;
  symbol: string;
  name: string;
  description: string;
  path: string;
  markPath?: string;
}
interface TypingHelper {
  value: string;
  // A letter is offered in both answer styles, a tone only when tones are asked.
  letter?: boolean;
  label: string;
  description: string;
  apply?: (value: string, start: number, end: number) => { value: string; caret: number };
}
export interface Transcription {
  parse?: (value: unknown) => { base: string; tone: number }[] | null;
  format: (value: string) => string;
  withoutTones: (value: string) => string;
  // For languages whose spelling keeps the dictionary tone when speech changes it.
  withTone?: (transcription: string, tone: Tone) => string;
  practiceSpelling: (value: string, focus?: SpellingFocus) => string;
  normalizeAnswer: (value: unknown, full?: boolean) => string | null;
  evaluate: (
    value: unknown,
    expected: string[],
    full?: boolean,
    focus?: SpellingFocus,
    alternatives?: string[][],
  ) => boolean | null;
}
export type ZodiacAnimal =
  | 'rat'
  | 'ox'
  | 'tiger'
  | 'rabbit'
  | 'dragon'
  | 'snake'
  | 'horse'
  | 'goat'
  | 'monkey'
  | 'rooster'
  | 'dog'
  | 'pig';
export type GuestName = ZodiacAnimal | 'buffalo' | 'cat';
export interface LanguageProfile extends Transcription {
  id: string;
  slug: string;
  label: string;
  romanization: string;
  transcriptionSystem: string;
  storageKey: string;
  defaultScript: string;
  scripts: readonly string[];
  scriptLabels: Readonly<Record<string, string>>;
  textLanguages: Readonly<Record<string, string>>;
  tones: readonly Tone[];
  choiceCounts: readonly number[];
  stageChoices: readonly number[];
  challenges: readonly Challenge[];
  spellingFocuses: readonly SpellingFocus[];
  practiceToneContent: 'single' | 'mixed' | 'multi';
  usesToneMarks: boolean;
  allowWordSpaces: boolean;
  toneSummary: string;
  dictionarySources: readonly DictionarySource[];
  toneDefinitions: readonly ToneDefinition[];
  toneNotation: 'numbers' | 'marks';
  typingHelpers: readonly TypingHelper[];
  concealTone?: (text: string) => { base: string; index: number } | null;
  concealMeaning?: (text: string) => string;
  // Set when the written word is itself the Skyrail answer: the prompt leaves a gap for it.
  concealWord?: (text: string, word: string) => string;
  // Animals that stand in for others where the language is spoken
  zodiac?: Readonly<Partial<Record<ZodiacAnimal, GuestName>>>;
  // Skyrail asks only words of this many syllables, starting with one syllable of a word.
  railSyllables?: number;
  // Games whose Easy and Normal runs keep to more common words.
  tieredChallenges?: readonly Challenge[];
  // Space belongs to the answer; the up arrow replays instead.
  spaceInAnswer?: boolean;
  // What Skyrail players type, where the romanization's name would not be clear.
  spellingName?: string;
  guideName?: string;
  copy?: {
    homeTitle?: string;
    homeDescription?: string;
    guideDescription?: string;
    practiceDescription?: string;
    loading?: string;
    recordings?: string;
  };
  example: {
    text: string;
    parts: string[];
    initial: string;
    final: string;
    tone: Tone;
    transcription: string;
    written: string;
    gloss: string;
    forms?: Forms;
  };
}
export interface ExerciseConfig {
  challenge: Challenge;
  variant: string;
  difficulty: string;
  practice: boolean;
  format: 'drill' | 'rehearsal';
  length: number | 'endless';
  start: number;
  content: 'single' | 'multi' | 'mixed';
  spellingFocus: SpellingFocus;
  singleSyllableOnly: boolean;
  target: 'whole' | 'highlighted' | 'stage';
  tones: Tone[];
  choices: number;
  lives: 'standard' | 'unlimited';
  timer: 'off' | 'stage' | 'custom';
  seconds: number;
  focusIds: string[];
  reviewPrompts?: PracticePrompt[];
}
export type RunInput = Partial<ExerciseConfig>;
export interface PracticePrompt {
  id: string;
  targetIndex: number;
  choices: Tone[];
  /** Syllables to type in Skyrail. Tower questions always have one target. */
  targets?: number[];
  /** The door that was picked or the letters that were typed */
  answer?: Tone;
}
export type FailureReason = 'tone' | 'spelling' | 'timeout' | 'reveal';
interface ResultDetails {
  correct: boolean;
  terminal: boolean;
  expected?: string;
  landing?: boolean;
  recovered?: number;
  reason?: FailureReason;
  ignored?: boolean;
}
export type RunResult =
  | (ResultDetails & { kind: 'empty'; correct: false })
  | (ResultDetails & { kind: 'wrong'; correct: false })
  | (ResultDetails & { kind: 'correct'; correct: true; heartDrop?: true });
export interface RunSnapshot {
  config: ExerciseConfig;
  recordingId: string;
  recordingSignature: string;
  targets: number[];
  choices: Tone[];
  usedIds: string[];
  toneBag: Tone[];
  skippedReviews: number;
  heartAhead: boolean;
  opened: number;
  cleared: number;
  attempts: number;
  mistakes: number;
  guesses: number;
  lives: number | null;
  status: Run['status'];
  missedIds: string[];
  missedPrompts: PracticePrompt[];
  confusions: Record<string, number>;
  assisted: number;
  wordAssisted: boolean;
  promptState: Run['promptState'];
  lastAnswer: Tone | null;
  lastFailure: FailureReason | null;
  lastResult: RunResult | null;
  stages: Run['stages'];
}
export interface RunCheckpoint {
  run: RunSnapshot;
  deadline: number | null;
}
export interface Run {
  config: ExerciseConfig;
  profile: LanguageProfile;
  readonly heartAhead: boolean;
  world: Challenge;
  opened: number;
  cleared: number;
  attempts: number;
  mistakes: number;
  guesses: number;
  lives: number | null;
  maxLives: number | null;
  status: 'playing' | 'won' | 'lost' | 'complete';
  word: ExerciseRow;
  targets: number[];
  choices: Tone[];
  missedIds: string[];
  missedPrompts: PracticePrompt[];
  confusions: Record<string, number>;
  assisted: number;
  promptState: 'ready' | 'answered' | 'failed';
  lastAnswer: unknown;
  lastFailure: FailureReason | null;
  lastResult: RunResult | null;
  stages: { attempts: number; correct: number; mistakes: number }[];
  recorded?: boolean;
  newBest?: boolean;
  readonly goal: number | 'endless';
  readonly stage: number;
  // Whether Skyrail asks for every syllable of the word, or only for one of them
  readonly wholeWords: boolean;
  evaluateSpelling(value: unknown): boolean | null;
  expectedParts(): string[];
  expected(): string;
  spokenParts(): string[] | null;
  timeLimit(): number;
  markAssisted(): void;
  next(): ExerciseRow | false;
  // The recording that most likely comes next, to load it ahead of its question
  upcomingAudio(): string | null;
  replace(): ExerciseRow | false;
  answer(value: unknown): RunResult;
  // What was typed when the time ran out counts as the answer.
  fail(reason?: FailureReason, typed?: string): RunResult;
  finish(): boolean;
  snapshot(): RunSnapshot;
}
export type ControllerPhase =
  | 'idle'
  | 'listening'
  | 'answering'
  | 'review'
  | 'correct'
  | 'landing'
  | 'interrupted'
  | 'finished';
export interface ChallengeRecord {
  runs: number;
  wins: number;
  best: number;
  fewest: number | null;
}
// Who has moved in at home, whose year it is, and how festive it looks there
export interface HomeRewards {
  guests: readonly GuestName[];
  host: GuestName;
  nian: boolean;
  festival: number;
}
export interface Progress {
  version: number;
  settings: {
    script: string;
    toneVariant: string;
    tideVariant: string;
    tideDifficulty: string;
    typingButtons: boolean;
    practice: Record<Challenge, ExerciseConfig>;
  };
  records: {
    tone: Record<string, ChallengeRecord>;
    tide: Record<string, Record<string, ChallengeRecord>>;
  };
  practice: { runs: number; completed: number; cleared: number };
  missedIds: string[];
  confusions: Record<string, number>;
}
export interface AudioPlayer {
  preload?(paths: string[]): void;
  stop(): void;
  play(path: string): Promise<void>;
}

export type Destination = 'tone' | 'rail';
export interface Point {
  x: number;
  y: number;
}
export interface GameScene {
  scene: Destination;
  ending: Run['status'] | null;
  progress: number;
  count: number;
  phase: ControllerPhase;
  reason: FailureReason | null;
  selected: number;
  paused: boolean;
  entry: boolean;
  floor: number;
  answer: number;
  recovered: number;
  heartAhead: boolean;
  heartDrop: boolean;
  lives: number | null;
  maxLives: number | null;
  practice: boolean;
  timed: boolean;
  remaining: number;
  approach: number;
  // The animals of the zodiac in the order in which they join. This year's comes last.
  guests: readonly GuestName[];
  // Guide paths of the tones that were asked for, to be drawn after a correct answer.
  tones: readonly string[];
}
export interface WorldState extends Partial<Omit<GameScene, 'scene'>> {
  scene: 'hub' | Destination;
  progress: number;
  count: number;
  destination?: Destination;
  actor?: Point;
  onTravel?: (moving: boolean) => void;
  rewards?: HomeRewards;
  // The furthest bridge ever built decides which tram waits on the home screen.
  railProgress?: number;
  friendsPaused?: boolean;
  rewardInteraction?: string;
  // Which picture of a game's opening story is shown instead of the home screen
  story?: { world: Challenge; picture: number } | undefined;
  onHomeFriends?: (positions: Record<string, Point>) => void;
}

export interface WorldFrame
  extends
    Omit<WorldState, 'scene' | 'entry'>,
    ReturnType<typeof import('./world/world-motion.ts').sceneMotion> {
  scene: WorldState['scene'] | 'tower-entry' | 'tower-rest';
  actor: Point;
  entry: number;
  time: number;
  homeTime: number;
  direction: number;
  walking: boolean;
  reduced: boolean;
  elapsed: number;
  journey:
    | ReturnType<ReturnType<typeof import('./world/rail-journey.ts').createRailJourney>['tick']>
    | null
    | undefined;
  restTime?: number;
  // The highest row and the first column of the picture that a cropped scene still shows
  top?: number;
  left?: number;
  // While the camera climbs: how far it still has to go, and the storey it is leaving.
  climb?: number;
  cameFrom?: import('./world/tower-journey.ts').PreviousRoom | null;
  arrival?: number;
  departed?: boolean;
}
