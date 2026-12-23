import { query } from './dom.ts';

// A keyboard opens in several steps. After that, the page stays where the player scrolls it.
const OPENING = 700;

export function bindKeyboardViewport(app: HTMLElement) {
  let openedAt = -Infinity;
  function updateKeyboardViewport(focused = false) {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const input = query(app, '#transcription-answer');
    const windowHeight = Math.max(window.innerHeight, document.documentElement.clientHeight);
    const keyboardOpen =
      app.dataset.view === 'game' &&
      app.dataset.world === 'tide' &&
      viewport.width <= 700 &&
      (windowHeight - viewport.height > 110 || viewport.height < 540);
    const typing = keyboardOpen && input !== null && input === document.activeElement;
    const opens = keyboardOpen && !document.body.classList.contains('keyboard-open');
    document.body.classList.toggle('keyboard-open', keyboardOpen);
    document.body.classList.toggle('keyboard-tight', keyboardOpen && viewport.height < 400);
    document.documentElement.style.setProperty('--visual-height', viewport.height + 'px');
    document.documentElement.style.setProperty('--window-height', windowHeight + 'px');
    if (!typing) return;
    if (opens || focused) openedAt = performance.now();
    if (performance.now() - openedAt > OPENING) return;
    // The game fills the visible part of the page, and scrolling up brings back the site header.
    const layout = query(app, '.game-layout');
    const scroll = layout ? layout.getBoundingClientRect().top - viewport.offsetTop : 0;
    if (scroll) window.scrollBy({ top: scroll, behavior: 'instant' });
  }
  window.visualViewport?.addEventListener('resize', () => updateKeyboardViewport());
  document.addEventListener('focusin', () => updateKeyboardViewport(true));
  document.addEventListener('focusout', () => setTimeout(updateKeyboardViewport, 0));
}
