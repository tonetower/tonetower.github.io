import type { Challenge, GuestName } from '../types.ts';
import { query, queryAll, required } from '../ui/dom.ts';
import { speakerPortrait } from '../ui/guest-portrait.ts';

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
  // A conversation goes on. It does not start again when the button below it wakes up.
  const talking = query(app, '.stop-talk') && query(next, '.stop-talk');
  for (const selector of ['.game-controls', '.scene-question', '.game-panel'])
    if (!talking || selector !== '.scene-question')
      required(app, selector).replaceWith(required(next, selector));
  if (world === 'tide') updateTyping(app, next);
  const nextScene = required(next, '.world-scene');
  const content = required(nextScene, '.scene-content');
  required(scene, '.scene-content').replaceChildren(...Array.from(content.childNodes));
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
  {
    world,
    practice,
    statusText,
    speakers,
  }: {
    world: Challenge;
    practice: boolean;
    statusText: string;
    speakers: readonly GuestName[];
  },
) {
  app.dataset.view = 'game';
  app.dataset.world = world;
  app.dataset.practice = String(practice);
  const scene = query(app, '.world-scene');
  const next = app.ownerDocument.createElement('div');
  next.innerHTML = markup;
  queryAll(next, '.stop-line').forEach((line, i) =>
    line.prepend(speakerPortrait(speakers[i] ?? 'sprout')),
  );
  if (scene?.dataset.world === world) updateScene(app, scene, next, world);
  else app.replaceChildren(...Array.from(next.childNodes));
  app.dataset.outcome = required(app, '.game-layout').dataset.outcome;
  const status = required(app, '#audio-status');
  if (status.textContent !== statusText) status.textContent = statusText;
}
