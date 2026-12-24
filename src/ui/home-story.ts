import { OPENING } from '../game/story.ts';
import { required } from './dom.ts';
// Three pictures tell the story in the frame of the home screen, for whoever presses the button.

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
    stage?.toggleAttribute('data-story', telling);
    caption.hidden = !telling;
    open.hidden = telling;
    text.textContent = OPENING[at] ?? '';
    next.textContent = at === OPENING.length - 1 ? 'Off we go' : 'Next';
    show(telling ? at : undefined);
  }
  open.onclick = () => {
    tell(0);
    // On a phone the picture closes the page, and its text could start below the screen.
    caption.scrollIntoView({ block: 'nearest' });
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
}
