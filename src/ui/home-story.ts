import { OPENING } from '../game/story.ts';
import { required } from './dom.ts';
import { newsDot, showNews } from './news-dot.ts';
// Three pictures tell the story in the frame of the home screen, for whoever presses the button.

export const storyMarkup = /* HTML */ `<button
    type="button"
    id="open-story"
    class="secondary picture-button"
  >
    Story${newsDot}
  </button>
  <section class="story-caption" aria-label="The New Year is late" hidden>
    <p role="status"></p>
    <div class="story-actions">
      <button type="button" id="skip-story" class="text-button">Skip</button>
      <button type="button" id="next-story" class="primary">Next</button>
    </div>
  </section>`;

// The story is the same in every language, so it is new only once.
const openedKey = 'soundbound-story-opened';
function storyIsNew() {
  try {
    return localStorage.getItem(openedKey) === null;
  } catch {
    return false; // Without storage the dot would come back every time.
  }
}
function rememberStory() {
  try {
    localStorage.setItem(openedKey, '1');
  } catch {
    // Nothing to remember it with.
  }
}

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
  showNews(open, storyIsNew());
  open.onclick = () => {
    rememberStory();
    showNews(open, false);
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
