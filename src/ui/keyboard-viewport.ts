import { query } from './dom.ts';

// A keyboard opens in several steps. After that, the page stays where the player scrolls it.
const OPENING = 700;

// Skyrail on a phone lives in the room that the keyboard leaves. It keeps that room while the
// keyboard is closed for a moment, after a mistake or at a stop, so that nothing changes its place.
export function bindKeyboardViewport(app: HTMLElement) {
  let openedAt = -Infinity,
    wasOpen = false;
  let room: { width: number; height: number } | null = null;
  function updateKeyboardViewport(focused = false) {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const input = query(app, '#transcription-answer');
    const windowHeight = Math.max(window.innerHeight, document.documentElement.clientHeight);
    const { width, height } = viewport;
    const plays =
      app.dataset.view === 'game' && app.dataset.world === 'tide' && viewport.width <= 700;
    const keyboardOpen = plays && (windowHeight - height > 110 || height < 540);
    if (focused || (keyboardOpen && !wasOpen)) openedAt = performance.now();
    wasOpen = keyboardOpen;
    // A window with a mouse has no keyboard to wait for, and a phone may have been turned.
    if (!plays || room?.width !== width || !matchMedia('(pointer: coarse)').matches) room = null;
    // A row of suggestions comes and goes above the keys. The game stays clear of it.
    if (keyboardOpen) room = { width, height: Math.min(room?.height ?? height, height) };
    document.body.classList.toggle('keyboard-room', room !== null);
    document.body.classList.toggle('keyboard-tight', room !== null && room.height < 400);
    if (room) document.documentElement.style.setProperty('--room-height', room.height + 'px');
    if (!keyboardOpen || !input || input !== document.activeElement) return;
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
