import { sha256 } from '../lib/checksum.ts';
import { removeOutput } from './clean.ts';
import { readFile, readdir, mkdir, copyFile, writeFile, lstat, realpath } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { publicationManifest, safePublicationPath } from './manifest.ts';
import { buildCatalogs } from '../catalog/catalog.ts';
import { publishedCatalog } from './published-catalog.ts';
import { prepareSite, buildSite } from './vite.ts';
import { languages } from '../../src/languages/profiles.ts';
import { robots, sitemap, shareImagePath } from './pages.ts';
export async function publish(root = process.cwd()) {
  root = await realpath(root);
  const catalogs = Object.fromEntries(
    Object.entries(await buildCatalogs(root)).map(([id, catalog]) => [
      id,
      publishedCatalog(catalog),
    ]),
  );
  const destination = path.resolve(root, 'dist');
  await removeOutput(root, 'dist');
  await mkdir(destination, { recursive: true });
  const prepared = await prepareSite(root, catalogs);
  try {
    const built = await buildSite(root, prepared, destination);
    const outputs = (Array.isArray(built) ? built : [built]).flatMap((result) => {
      if (!('output' in result)) throw Error('Expected a single Vite build');
      return result.output.map((row) => row.fileName);
    });
    const staticFiles = [
      'LICENSE',
      'THIRD_PARTY_NOTICES.md',
      '.nojekyll',
      shareImagePath(),
      ...Object.values(languages).map((profile) => shareImagePath(profile.slug)),
      ...Object.values(catalogs).flatMap((c) => c.recordings.map((r) => r.audio)),
    ];
    for (const name of await readdir(path.join(root, 'assets/fonts')))
      if (/LICENSE|OFL/i.test(name)) staticFiles.push('assets/fonts/' + name);
    const assets = [...new Set(staticFiles)];
    for (let start = 0; start < assets.length; start += 32) {
      await Promise.all(
        assets.slice(start, start + 32).map(async (name) => {
          if (!safePublicationPath(name)) throw Error('Asset outside publication root: ' + name);
          const from = path.join(root, name),
            info = await lstat(from),
            actual = await realpath(from);
          if (!info.isFile() || info.isSymbolicLink() || !actual.startsWith(root + path.sep))
            throw Error('Expected a regular publication file: ' + name);
          const target = path.join(destination, name);
          await mkdir(path.dirname(target), { recursive: true });
          await copyFile(from, target);
        }),
      );
    }
    const catalogFiles = Object.keys(catalogs).map((id) => 'catalogs/' + id + '.json');
    await mkdir(path.join(destination, 'catalogs'), { recursive: true });
    for (const [id, catalog] of Object.entries(catalogs))
      await writeFile(
        path.join(destination, 'catalogs', id + '.json'),
        JSON.stringify(catalog) + '\n',
      );
    await writeFile(path.join(destination, 'sitemap.xml'), sitemap());
    await writeFile(path.join(destination, 'robots.txt'), robots());
    const names = [
      ...new Set([...outputs, ...staticFiles, ...catalogFiles, 'sitemap.xml', 'robots.txt']),
    ].sort();
    const files = [];
    for (let start = 0; start < names.length; start += 32) {
      files.push(
        ...(await Promise.all(
          names.slice(start, start + 32).map(async (name) => {
            if (!safePublicationPath(name)) throw Error('Invalid Vite output path.');
            const bytes = await readFile(path.join(destination, name));
            return { name, bytes: bytes.length, sha256: sha256(bytes) };
          }),
        )),
      );
    }
    await writeFile(
      path.join(destination, publicationManifest),
      JSON.stringify({ version: 1, files }) + '\n',
    );
    console.log('Prepared dist/: ' + names.length + ' files. Upload only dist/.');
    return { destination, files: [...names, publicationManifest].sort() };
  } finally {
    await prepared.dispose();
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  await publish();
