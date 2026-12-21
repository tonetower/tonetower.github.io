import { query } from './dom.ts';

export function bindKeyboardViewport(app: HTMLElement) {
  function updateKeyboardViewport() {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const input = query(app, '#transcription-answer');
    const keyboardOpen =
      app.dataset.view === 'game' &&
      app.dataset.world === 'tide' &&
      viewport.width <= 700 &&
      (Math.max(window.innerHeight, document.documentElement.clientHeight) - viewport.height >
        110 ||
        viewport.height < 540);
    document.body.classList.toggle('keyboard-open', keyboardOpen);
    document.body.classList.toggle('keyboard-tight', keyboardOpen && viewport.height < 400);
    document.documentElement.style.setProperty('--visual-height', viewport.height + 'px');

    const scene = keyboardOpen && query(app, '.scene-frame');
    if (!scene || !input || input !== document.activeElement) return;
    const top = viewport.offsetTop + 8;
    const bottom = viewport.offsetTop + viewport.height - 8;
    const sceneTop = scene.getBoundingClientRect().top;
    // Keep the typing buttons in view with the answer.
    const inputBottom = (query(app, '.typing-tools:not([hidden])') ?? input).getBoundingClientRect()
      .bottom;
    const scroll = Math.min(sceneTop - top, Math.max(0, inputBottom - bottom));
    if (scroll) window.scrollBy({ top: scroll, behavior: 'instant' });
  }
  window.visualViewport?.addEventListener('resize', updateKeyboardViewport);
  document.addEventListener('focusin', updateKeyboardViewport);
  document.addEventListener('focusout', () => setTimeout(updateKeyboardViewport, 0));
}
