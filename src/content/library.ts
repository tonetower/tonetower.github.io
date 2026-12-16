import type { Catalog, ExerciseRow, LanguageProfile } from '../types.ts';
import { siteURL } from '../site-root.ts';
import { referenceRows, rowsFromValidatedCatalog, validateCatalog } from './catalog.ts';

export function createLibrary(profile: LanguageProfile, script: () => string) {
  let catalog: Catalog | null = null;
  let data: ExerciseRow[] = [];
  let libraryRequest: Promise<ExerciseRow[]> | null = null;
  function loadLibrary(): Promise<ExerciseRow[]> {
    if (catalog) return Promise.resolve(data);
    return (libraryRequest ??= (async () => {
      const response = await fetch(siteURL('catalogs/' + profile.id + '.json'), {
        cache: 'no-cache',
      });
      if (!response.ok) throw Error('The recording library could not load.');
      const next = validateCatalog(await response.json(), profile);
      const rows = rowsFromValidatedCatalog(next, script());
      const references = referenceRows(next, rows);
      if (next.availability?.ready !== false && references.length !== profile.tones.length)
        throw Error('The tone references are incomplete.');
      catalog = next;
      data = rows;
      return rows;
    })().finally(() => {
      libraryRequest = null;
    }));
  }

  return {
    load: loadLibrary,
    get catalog() {
      return catalog;
    },
    get rows() {
      return data;
    },
    setScript(next: string) {
      if (catalog) data = rowsFromValidatedCatalog(catalog, next);
    },
  };
}
