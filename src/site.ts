import type { LanguageProfile } from './types.ts';
import { languages } from './languages/profiles.ts';
export const site = {
  siteUrl: 'https://tonetower.github.io/',
  repository: 'https://github.com/tonetower/tonetower.github.io',
};
interface Metadata {
  path: string;
  title: string;
  description: string;
  // What a chat shows below a link, where the page has more to say than its name
  share?: { title: string; description: string };
}
export const chooser: Metadata = {
  path: '',
  title: 'Tone Tower – Free Tone Training & Pronunciation Games',
  description:
    'Train your ear with free Cantonese, Mandarin and Vietnamese tone games. Listen to words, identify tones and practise Jyutping, Pinyin or Vietnamese spelling.',
  share: {
    title: 'Free browser game to practice tones and spelling',
    description: 'Cantonese, Mandarin and Vietnamese. Listen to words and pick the right tones.',
  },
};
// Search results keep the longer title. In a chat the picture asks the question,
// and the text says what the link is. The Vietnamese voice is synthetic.
export const shareText = ({ title, description, share }: Metadata) =>
  share ?? { title, description };
export function languagePages(profile: LanguageProfile): Record<string, Metadata> {
  const root = profile.slug + '/',
    copy = profile.copy ?? {};
  const { label, romanization } = profile;
  const vietnamese = profile.id === 'vi';
  return {
    home: {
      path: root,
      title: copy.homeTitle ?? `${label} Tone Trainer & ${romanization} Games – Tone Tower`,
      description:
        copy.homeDescription ??
        `Listen to ${label} words and pick the right tone in Tone Tower. Type what you hear in ${romanization} in Skyrail, with or without tone numbers.`,
      share: {
        title: `Free browser game to practice ${label} tones and ${vietnamese ? '' : romanization + ' '}spelling`,
        description: vietnamese
          ? 'Listen to words and pick the right tones.'
          : 'Listen to real audio and pick the right tones.',
      },
    },
    sounds: {
      path: root + 'guide/',
      title: vietnamese
        ? 'Vietnamese Tones – Pronunciation & Audio Guide | Tone Tower'
        : `Learn ${romanization} – ${label} Pronunciation & Audio Guide | Tone Tower`,
      description:
        copy.guideDescription ??
        `Learn how ${romanization} represents ${label} pronunciation. Hear examples of initials, finals and tones and see how they fit together in a syllable.`,
    },
    practice: {
      path: root + 'practice/',
      title: vietnamese
        ? 'Vietnamese Tone & Spelling Practice – Tone Tower'
        : `${label} Tone & ${romanization} Practice – Tone Tower`,
      description:
        copy.practiceDescription ??
        `Choose ${label} tones to compare or practise ${romanization} spelling by ear. Focus on tricky sounds at your own pace without a timer or lives.`,
    },
    about: {
      path: root + 'about/',
      title: `About Tone Tower – ${label} Games & Audio Sources`,
      description: vietnamese
        ? 'Learn how Tone Tower teaches Vietnamese tones and spelling by ear, how its synthetic speech is generated and where to find the open-source project.'
        : `Explore the ${label} listening and ${romanization} spelling games, learn where the recordings and readings come from and find the open-source project.`,
    },
  };
}

export function structuredData(metadata: Metadata, profile?: LanguageProfile, page?: string) {
  const url = new URL(metadata.path, site.siteUrl).href;
  const website = { '@id': site.siteUrl + '#website' };
  const common = {
    '@context': 'https://schema.org',
    url,
    description: metadata.description,
    inLanguage: 'en',
    isAccessibleForFree: true,
  };
  if (!profile) return { ...common, ...website, '@type': 'WebSite', name: 'Tone Tower' };
  const application = { '@id': new URL(profile.slug + '/#app', site.siteUrl).href };
  const details = { ...common, isPartOf: website, name: metadata.title };
  if (page === 'about') return { ...details, '@type': 'AboutPage', about: application };
  const teaches = [profile.label + ' tone recognition'];
  teaches.push((profile.spellingName ?? profile.romanization) + ' spelling');
  if (page === 'home')
    return {
      ...details,
      ...application,
      '@type': 'WebApplication',
      name: 'Tone Tower – ' + profile.label,
      applicationCategory: 'EducationalApplication',
      browserRequirements: 'Requires JavaScript and audio playback',
      teaches,
    };
  return {
    ...details,
    '@type': 'LearningResource',
    teaches,
    learningResourceType: page === 'sounds' ? 'Pronunciation guide' : 'Listening exercise',
    isPartOf: application,
  };
}

export const pages = Object.fromEntries(
  Object.values(languages).flatMap((profile) =>
    Object.entries(languagePages(profile)).map(([page, metadata]) => [
      profile.id + ':' + page,
      { ...metadata, page, language: profile.id },
    ]),
  ),
);
export function pageFromLocation(url: URL, base: URL, profile: LanguageProfile) {
  const relative = url.pathname.startsWith(base.pathname)
    ? url.pathname.slice(base.pathname.length).replace(/index\.html$/, '')
    : '';
  return (
    Object.keys(languagePages(profile)).find(
      (key) => languagePages(profile)[key].path === relative,
    ) ?? 'home'
  );
}
