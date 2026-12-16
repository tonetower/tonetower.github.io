interface GuidePlayback {
  source: string;
  playing: boolean;
  ended: boolean;
  duration: number;
  time: number;
  error: number | null | undefined;
}
interface Window {
  __nativeGuidePlayback: GuidePlayback[];
  __audioEndDelay?: number;
  __audioPlays: string[];
  __guideAudio: string[];
  __rejectGuideAudio?: boolean;
  __heartLabels: (number | undefined)[][];
  __railHeartLabels: string[];
  __originalAudioPlay: HTMLAudioElement['play'];
  delivery: [RequestInit['keepalive'], RequestInit['credentials'], RequestInit['referrerPolicy']][];
}
