import type { Catalog } from '../../src/types.ts';

// The site downloads a catalog before the first run. Dictionary evidence, word frequencies and
// review notes stay in catalogs/ for the content tools; credits and licences are published.
export function publishedCatalog(catalog: Catalog): Catalog {
  return {
    ...catalog,
    entries: catalog.entries.map(({ id, forms, gloss, practiceTier }) => ({
      id,
      forms,
      gloss,
      practiceTier,
    })),
    pronunciations: catalog.pronunciations.map(({ id, entryId, syllables }) => ({
      id,
      entryId,
      syllables,
    })),
    recordings: catalog.recordings.map((recording) => ({
      id: recording.id,
      pronunciationId: recording.pronunciationId,
      audio: recording.audio,
      realizedTones: recording.realizedTones,
      recordedJyutping: recording.recordedJyutping,
      alternateJyutping: recording.alternateJyutping,
      toneTargets: recording.toneTargets,
      referenceOnly: recording.referenceOnly,
      source: recording.source,
      author: recording.author,
      license: recording.license,
      licenseUrl: recording.licenseUrl,
      conversion: recording.conversion,
      synthetic: recording.synthetic,
      speakerId: recording.speakerId,
    })),
  };
}
