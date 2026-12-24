import { OPENINGS } from '../game/story.ts';
import type { Challenge, WorldState } from '../types.ts';
import { required } from './dom.ts';
import { newsDot, showNews } from './news-dot.ts';
// Three pictures tell the story of the chosen game in the frame of the home screen, for whoever
// presses the button.

export const storyMarkup = /* HTML */ `<button
    type="button"
    id="open-story"
    class="secondary picture-button"
  >
    Story${newsDot}
  </button>
  <section class="story-caption" hidden>
    <p role="status"></p>
    <div class="story-actions">
      <button type="button" id="skip-story" class="text-button">Skip</button>
      <button type="button" id="next-story" class="primary">Next</button>
    </div>
  </section>`;

// The stories are the same in every language, so each of them is new only once.
const openedKeys: Record<Challenge, string> = {
  tone: 'soundbound-story-opened',
  tide: 'soundbound-skyrail-story-opened',
};
function storyIsNew(world: Challenge) {
  try {
    return localStorage.getItem(openedKeys[world]) === null;
  } catch {
    return false; // Without storage the dot would come back every time.
  }
}
function rememberStory(world: Challenge) {
  try {
    localStorage.setItem(openedKeys[world], '1');
  } catch {
    // Nothing to remember it with.
  }
}

export function bindStory(container: HTMLElement, show: (story: WorldState['story']) => void) {
  const open = required(container, '#open-story');
  const caption = required(container, '.story-caption');
  const text = required(caption, 'p');
  const next = required(caption, '#next-story');
  const skip = required(caption, '#skip-story');
  const stage = caption.parentElement;
  let world: Challenge | undefined;
  let picture = 0;
  function tell(at: number) {
    if (!world) return;
    const { title, pictures, start } = OPENINGS[world];
    picture = at;
    const telling = at < pictures.length;
    if (telling) rememberStory(world);
    showNews(open, storyIsNew(world));
    stage?.toggleAttribute('data-story', telling);
    caption.hidden = !telling;
    caption.setAttribute('aria-label', title);
    open.hidden = telling;
    text.textContent = pictures[at] ?? '';
    next.textContent = at === pictures.length - 1 ? start : 'Next';
    show(telling ? { world, picture: at } : undefined);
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
    tell(Infinity);
    open.focus({ preventScroll: true });
  };
  // Whoever chooses the other game while a story is told hears that one from its beginning.
  return function choose(chosen: Challenge) {
    if (chosen === world) return;
    world = chosen;
    if (caption.hidden) showNews(open, storyIsNew(world));
    else tell(0);
  };
}
