import { createHash } from 'node:crypto';

export const sha256 = (bytes: string | Uint8Array) =>
  createHash('sha256').update(bytes).digest('hex');

// Commons identifies original downloads by SHA-1.
export const sha1 = (bytes: Uint8Array) => createHash('sha1').update(bytes).digest('hex');
