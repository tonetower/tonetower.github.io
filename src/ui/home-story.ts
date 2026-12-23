import { OPENING } from '../game/story.ts';
import { required } from './dom.ts';
// Three pictures tell the story in the frame of the home screen. They open by themselves once in
// every browser, never block the games below, and stay available behind a small button.

const SEEN = 'tone-tower-story';
function alreadyTold() {
  try {
    return localStorage.getItem(SEEN) !== null;
  } catch {
    return true;
  }
}
// Whoever starts a game has seen enough, and wants to come back to the home screen.
export function rememberStory() {
  try {
    localStorage.setItem(SEEN, '1');
  } catch {
    // Without storage the story simply waits behind its button.
  }
}

export const storyMarkup = /* HTML */ `<button
    type="button"
    id="open-story"
    class="secondary story-open"
  >
    Story
  </button>
  <section class="story-caption" aria-label="The New Year is late" hidden>
    <p role="status"></p>
    <div class="story-actions">
      <button type="button" id="skip-story" class="text-button">Skip</button>
      <button type="button" id="next-story" class="primary">Next</button>
    </div>
  </section>`;

export function bindStory(container: HTMLElement, show: (picture: number | undefined) => void) {
  const open = required(container, '#open-story');
  const caption = required(container, '.story-caption');
  const text = required(caption, 'p');
  const next = required(caption, '#next-story');
  const skip = required(caption, '#skip-story');
  const stage = caption.parentElement;
  let picture = 0;
  function tell(at: number) {
    picture = at;
    const telling = at < OPENING.length;
    if (!telling) rememberStory();
    stage?.toggleAttribute('data-story', telling);
    caption.hidden = !telling;
    open.hidden = telling;
    text.textContent = OPENING[at] ?? '';
    next.textContent = at === OPENING.length - 1 ? 'Off we go' : 'Next';
    show(telling ? at : undefined);
  }
  open.onclick = () => {
    tell(0);
    next.focus({ preventScroll: true });
  };
  next.onclick = () => {
    tell(picture + 1);
    if (caption.hidden) open.focus({ preventScroll: true });
  };
  skip.onclick = () => {
    tell(OPENING.length);
    open.focus({ preventScroll: true });
  };
  if (!alreadyTold()) tell(0);
}
