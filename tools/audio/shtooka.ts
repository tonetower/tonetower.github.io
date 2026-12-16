import path from 'node:path';
import { readJSON } from '../lib/json.ts';
import { validateInventory } from './inventory.ts';

export const shtookaInventory = (root: string) =>
  path.join(root, 'data/audio/mandarin-shtooka.json');

export function loadShtooka(root: string) {
  return readJSON(shtookaInventory(root), {
    version: 1,
    collectionId: 'cmn',
    language: 'cmn',
    recordings: [],
  }).then((inventory) => validateInventory(inventory, 'cmn', 'cmn', { shtooka: true }));
}
