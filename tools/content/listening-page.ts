import { readFileSync } from 'node:fs';
import { transformSync } from 'esbuild';
// Compile the standalone script independently of the Node loader and its private helpers.
const script = transformSync(readFileSync(new URL('./review-app.ts', import.meta.url), 'utf8'), {
  loader: 'ts',
  format: 'iife',
  globalName: 'listeningReview',
  target: 'es2022',
}).code;
export function listeningPage(payload: import('./review-types.ts').ReviewPayload) {
  const data = JSON.stringify(payload).replace(/</g, '\\u003c');
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Tone Tower listening review</title>
  <style>body{font:16px system-ui;max-width:960px;margin:2em auto;padding:0 1em;background:#f4f3ef;color:#1b2938}article{padding:1em;margin:1em 0;background:white;border:1px solid #ccc;border-radius:8px}h2{font-size:1.2em}small{font-size:.75em;overflow-wrap:anywhere}label{display:block;margin:.6em 0}.inline{display:inline-block;margin-right:1em}input,select,button{font:inherit;padding:.4em;max-width:100%;box-sizing:border-box}input:not([type=checkbox]){width:100%}audio{width:100%}.warning{color:#884300}nav{display:flex;gap:.5em;flex-wrap:wrap}a{color:#125ca2}#message{min-height:1.5em}</style>
  <h1>Optional listening review · ${payload.language === 'yue' ? 'Cantonese' : 'Mandarin'}</h1>
  <p>Untouched recordings remain playable. Dictionary matching is not human listening review. Uncertain decisions disable tone questions while retaining suitable spelling exercises.</p>
  <p>Save drafts in this browser, export a JSON batch, then run <code>npm run audio:import-review -- --language ${payload.language} --file PATH</code> and <code>npm run catalog</code>. Refresh this page after import. Drafts do not modify source data.</p>
  <label>Reviewer <input id="reviewer" autocomplete="name"></label>
  <label>Find text, transcription, recording ID, meaning, or speaker <input id="search" type="search"></label>
  <nav><label>Status <select id="status-filter"><option value="">All statuses</option>${['unreviewed', 'approved', 'uncertain', 'rejected', 'stale'].map((s) => `<option>${s}</option>`).join('')}</select></label><label>Speaker <select id="speaker-filter"></select></label></nav>
  <nav><button id="previous">Previous</button><span id="count"></span><button id="next">Next</button><button id="export">Export edited reviews</button></nav>
  <p id="draft-status"></p><p id="message" role="status" aria-live="polite"></p><main id="items"></main>
  <script>${script}\nlisteningReview.reviewApp(${data});</script></html>`;
}
