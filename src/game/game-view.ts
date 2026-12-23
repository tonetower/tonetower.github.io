import type { Challenge } from '../types.ts';
import { query, required } from '../ui/dom.ts';

export function setGameOutcome(app: HTMLElement, outcome: string) {
  app.dataset.outcome = outcome;
  required(app, '.game-layout').dataset.outcome = outcome;
}

function updateTyping(app: HTMLElement, next: HTMLElement) {
  const input = required(app, '#transcription-answer');
  const fresh = required(next, '#transcription-answer');
  if (input.value !== fresh.value) input.value = fresh.value;
  input.disabled = fresh.disabled;
  input.removeAttribute('aria-invalid');
  input.placeholder = fresh.placeholder;
  required(app, '#check-answer').disabled = required(next, '#check-answer').disabled;
  for (const selector of ['#typed-form > label', '#input-status'])
    required(app, selector).textContent = required(next, selector).textContent;
  required(app, '.rail-review-actions').replaceWith(required(next, '.rail-review-actions'));
}

// Keep the canvas and spelling input mounted across prompts so travel, focus and composition survive.
function updateScene(app: HTMLElement, scene: HTMLElement, next: HTMLElement, world: Challenge) {
  for (const selector of ['.game-controls', '.scene-question', '.game-panel'])
    required(app, selector).replaceWith(required(next, selector));
  if (world === 'tide') updateTyping(app, next);
  const nextScene = required(next, '.world-scene');
  const content = required(nextScene, '.scene-content');
  const talk = query(scene, '.stop-talk') && query(scene, '#continue-game');
  const nextTalk = query(content, '.stop-talk') && query(content, '#continue-game');
  // A conversation goes on. It does not start again when its button wakes up.
  if (talk && nextTalk) talk.disabled = nextTalk.disabled;
  else required(scene, '.scene-content').replaceChildren(...Array.from(content.childNodes));
  required(scene, '.world-sr-only').textContent = required(nextScene, '.world-sr-only').textContent;
  Object.assign(scene.dataset, nextScene.dataset);
  const layout = required(app, '.game-layout');
  Object.assign(layout.dataset, required(next, '.game-layout').dataset);
  query(layout, '.pause-overlay')?.remove();
  const overlay = query(next, '.pause-overlay');
  if (overlay) layout.append(overlay);
}

export function renderGameView(
  app: HTMLElement,
  markup: string,
  world: Challenge,
  practice: boolean,
  statusText: string,
) {
  app.dataset.view = 'game';
  app.dataset.world = world;
  app.dataset.practice = String(practice);
  const scene = query(app, '.world-scene');
  if (scene?.dataset.world === world) {
    const next = app.ownerDocument.createElement('div');
    next.innerHTML = markup;
    updateScene(app, scene, next, world);
  } else app.innerHTML = markup;
  app.dataset.outcome = required(app, '.game-layout').dataset.outcome;
  const status = required(app, '#audio-status');
  if (status.textContent !== statusText) status.textContent = statusText;
}
