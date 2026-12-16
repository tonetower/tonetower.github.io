import type { Destination } from '../types.ts';
const navigationKeys = new Set(['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown', 'Home', 'End']);

/** Keep map shortcuts scoped to the home view and out of native form controls. */
export function bindMapNavigation({
  document,
  container,
  getDestination,
  onSelect,
  onStart,
  isBlocked = () => false,
  destinations = ['tone', 'rail'],
}: {
  document: Document;
  container: HTMLElement;
  getDestination: () => Destination;
  onSelect: (destination: Destination) => void;
  onStart: () => void;
  isBlocked?: () => boolean;
  destinations?: Destination[];
}) {
  function keydown(event: KeyboardEvent) {
    if (
      event.defaultPrevented ||
      event.isComposing ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      event.shiftKey ||
      isBlocked()
    )
      return;
    const enter = event.key === 'Enter';
    if (!enter && !navigationKeys.has(event.key)) return;
    const target = event.target ?? document.activeElement ?? document.body;
    if (!target || !(target instanceof Element)) return;
    const pageFocus =
      target === document.body || target === document.documentElement || target === container;
    if (!pageFocus && !container.contains(target)) return;
    if (
      ('isContentEditable' in target && target.isContentEditable) ||
      target?.closest?.('input, textarea, select, [contenteditable]')
    )
      return;
    const control = target?.closest?.('button, a, summary, [role="button"], [role="link"]');
    const mode = target.closest<HTMLButtonElement>('[data-destination]');
    const destination = destinations.find((d) => d === mode?.dataset.destination);
    const modeButton =
      mode && container.contains(mode) && destination && control === mode ? mode : null;
    if ((control && !modeButton) || modeButton?.disabled) return;
    if (enter) {
      if (event.repeat) return;
      event.preventDefault();
      // Tab can focus a different mode before it has been selected.
      if (modeButton && destination && destination !== getDestination()) onSelect(destination);
      onStart();
      return;
    }
    const selectedIndex = destinations.indexOf(getDestination());
    const index = selectedIndex < 0 ? 0 : selectedIndex;
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? destinations.length - 1
          : (index +
              (event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 1) +
              destinations.length) %
            destinations.length;
    const value = destinations[next];
    event.preventDefault();
    onSelect(value);
    container
      .querySelector<HTMLElement>('[data-mode-card][data-destination="' + value + '"]')
      ?.focus({ preventScroll: true });
  }
  document.addEventListener('keydown', keydown);
  return () => document.removeEventListener('keydown', keydown);
}
