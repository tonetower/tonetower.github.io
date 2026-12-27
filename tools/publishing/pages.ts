import { escape } from '../../src/ui/dom.ts';
import { chooser, pages, shareText, site, languagePages, structuredData } from '../../src/site.ts';
import { languages } from '../../src/languages/profiles.ts';
import { aboutPageMarkup, soundPageMarkup } from '../../src/ui/info-pages.ts';
import { catalogRows, referenceRows } from '../../src/content/catalog.ts';
import { scriptSettingMarkup } from '../../src/ui/site-controls.ts';

// The words on the doors in assets/brand/share-*.png
const SHARE_WORDS: Record<string, string> = {
  cmn: '买 and 卖',
  yue: '買 and 賣',
  vi: 'muối and muỗi',
};
export function shareImagePath(slug = 'card') {
  return 'assets/brand/share-' + slug + '.png';
}
function headValues(
  metadata: typeof chooser,
  data: ReturnType<typeof structuredData>,
  profile?: import('../../src/types.ts').LanguageProfile,
): Record<string, string> {
  const share = shareText(metadata);
  const json = JSON.stringify(data).replaceAll('<', '\\u003c');
  return {
    title: escape(metadata.title),
    description: escape(metadata.description),
    shareTitle: escape(share.title),
    shareDescription: escape(share.description),
    canonical: escape(new URL(metadata.path, site.siteUrl).href),
    shareImage: escape(new URL(shareImagePath(profile?.slug), site.siteUrl).href),
    shareAlt: escape(
      `Can you hear the difference? A small sprout stands between two doors that read ${SHARE_WORDS[profile?.id ?? 'yue']}.`,
    ),
    structuredData: '<script type="application/ld+json" id="page-schema">' + json + '</script>',
  };
}
function fillTemplate(template: string, values: Record<string, string>) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, token: string) => {
    if (!(token in values)) throw Error('Unknown page token: ' + token);
    return values[token];
  });
}
export function renderChooser(template: string) {
  return fillTemplate(template, headValues(chooser, structuredData(chooser)));
}
export function robots() {
  return 'User-agent: *\nAllow: /\n\nSitemap: ' + new URL('sitemap.xml', site.siteUrl).href + '\n';
}
function localizeLinks(html: string, profile: import('../../src/types.ts').LanguageProfile) {
  const routes = languagePages(profile);
  for (const [from, to] of [
    ['./', routes.home.path],
    ['guide/', routes.sounds.path],
    ['about/', routes.about.path],
    ['practice/', routes.practice.path],
  ])
    html = html.replaceAll('href="' + from + '"', 'href="' + to + '"');
  return html;
}
export function renderPage(
  template: string,
  key: string,
  catalog?: import('../../src/types.ts').Catalog,
) {
  const metadata = pages[key];
  if (!metadata) throw Error('Unknown language page: ' + key);
  const profile = languages[metadata.language],
    page = metadata.page;
  const values: Record<string, string> = {
    ...headValues(metadata, structuredData(metadata, profile, page), profile),
    language: escape(profile.label),
    romanization: escape(profile.romanization),
    guideName: escape(profile.guideName ?? profile.romanization + ' guide'),
    loading: escape(
      profile.copy?.loading ??
        'Play Tone Tower and Skyrail to practise ' +
          profile.label +
          ' tones and ' +
          profile.romanization +
          ' spelling.',
    ),
    scriptSetting: scriptSettingMarkup(profile),
  };
  let html = fillTemplate(localizeLinks(template, profile), values);
  html = html.replace('<html lang="en">', '<html lang="en" data-language="' + profile.id + '">');
  const rootPrefix = '../'.repeat(metadata.path.split('/').filter(Boolean).length);
  html = html.replace(/<base[^>]*>/, '');
  html = html.replace('<html lang="en"', '<html lang="en" data-site-root="' + rootPrefix + '"');
  html = html.replace(
    'class="skip-link" href="#app"',
    'class="skip-link" href="' + metadata.path + '#app"',
  );
  const rows = catalog ? catalogRows(catalog, profile) : [],
    anchors = catalog ? referenceRows(catalog, rows) : [];
  const guide = soundPageMarkup(anchors, profile.toneDefinitions, rows, profile);
  if (catalog) {
    // Use the recordings the guide actually resolved, including any fallback examples.
    const guideIds = new Set([...guide.matchAll(/\bdata-guide-word="([^"]+)"/g)].map((m) => m[1]));
    const referenceIds = new Set(catalog.references.map((reference) => reference.recordingId));
    const recordings = catalog.recordings.filter(
      (recording) => referenceIds.has(recording.id) || guideIds.has(escape(recording.id)),
    );
    const pronunciationIds = new Set(recordings.map((recording) => recording.pronunciationId));
    const pronunciations = catalog.pronunciations.filter((p) => pronunciationIds.has(p.id));
    const entryIds = new Set(pronunciations.map((p) => p.entryId));
    const guideCatalog = {
      version: catalog.version,
      language: catalog.language,
      transcriptionSystem: catalog.transcriptionSystem,
      entries: catalog.entries.filter((entry) => entryIds.has(entry.id)),
      pronunciations,
      recordings,
      references: catalog.references,
      hskSource: catalog.hskSource,
      availability: catalog.availability,
    };
    const json = JSON.stringify(guideCatalog).replace(/</g, '\\u003c');
    html = html.replace(
      '</body>',
      () => `<script type="application/json" id="guide-catalog">${json}</script>\n</body>`,
    );
  }
  let content;
  if (page === 'about') content = aboutPageMarkup(profile);
  if (page === 'sounds') content = guide;
  if (page === 'practice')
    content =
      '<div class="loading-state"><h1>Practice Workshop</h1><p>' +
      escape(metadata.description) +
      '</p><p>Loading your exercises…</p><noscript>Enable JavaScript to practise.</noscript></div>';
  if (content)
    html = html.replace(
      /(<main id="app" tabindex="-1">)[\s\S]*?(<\/main>)/,
      '$1' + localizeLinks(content, profile) + '$2',
    );
  html = html
    .replace(/ aria-current="page"/g, '')
    .replace('data-nav-page="' + page + '"', 'data-nav-page="' + page + '" aria-current="page"');
  // Page links are relative to the deployment root; Vite owns source asset URLs.
  html = html.replace(/\b(href|src)="([^"]+)"/g, (match, attr, ref) => {
    if (/^(?:[a-z][\w+.-]*:|\/\/|#|\/)/i.test(ref)) return match;
    if (ref.startsWith('src/') || ref.startsWith('assets/brand/') || ref === 'favicon.ico')
      return attr + '="/' + ref + '"';
    return attr + '="' + rootPrefix + ref + '"';
  });
  return html;
}
export function sitemap() {
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    ['', ...Object.values(pages).map((page) => page.path)]
      .map((route) => '  <url><loc>' + new URL(route, site.siteUrl).href + '</loc></url>')
      .join('\n') +
    '\n</urlset>\n'
  );
}
