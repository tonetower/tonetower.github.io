export interface Decision {
  status: string;
  reviewer: string;
  reviewedAt: string;
  reason: string;
  recordingSha256: string;
  contentSha256: string;
  qualityIssues?: string[];
  pronunciationId?: string;
  recordedJyutping?: string[];
  alternateJyutping?: string[][];
  realizedTones?: number[];
  toneTargets?: number[];
  referenceTargets?: number[];
}
export interface Draft {
  decision: Decision;
  previousRevision: string;
}
export interface ReviewPayload {
  language: string;
  items: ReviewItem[];
  qualityIssues: readonly string[];
  maxTone: number;
  audioBase: string;
}
export interface ReviewItem {
  excluded?: boolean;
  recordingId: string;
  text: string;
  speaker?: string;
  speakerId?: string;
  source?: string;
  audio: string;
  audioAvailable: boolean;
  reviewStatus: string;
  previousRevision: string;
  recordingSha256: string | null;
  contentSha256: string;
  decision?: Decision | null;
  pronunciationId?: string;
  realizedTones?: import('../../src/types.ts').Tone[];
  toneTargets?: number[];
  candidates: {
    pronunciationId: string;
    syllables: { transcription: string; tone: import('../../src/types.ts').Tone }[];
    gloss?: string;
  }[];
}

export type SavedDecision = Omit<Decision, 'status'> &
  (
    | { status: 'approved'; pronunciationId: string; realizedTones: number[]; correction?: true }
    | { status: 'uncertain' | 'unreviewed' | 'rejected' }
  );
export type Evidence = Pick<
  ReviewItem,
  'recordingId' | 'recordingSha256' | 'contentSha256' | 'candidates'
>;
