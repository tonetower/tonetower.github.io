// A phone held sideways has no room for a game, least of all with its keyboard open. Tablets do.
const PHONE_WIDTH = 500;
// The cover screen of a folded phone is nearly square, so turning it gains nothing.
const SQUARE = 1.3;

// The window says little here: a keyboard can leave an upright phone a window that is wider than
// it is high.
export function heldSideways() {
  const { orientation, width, height } = window.screen;
  return (
    matchMedia('(hover: none) and (pointer: coarse)').matches &&
    Math.min(width, height) < PHONE_WIDTH &&
    Math.max(width, height) > Math.min(width, height) * SQUARE &&
    (orientation?.type.startsWith('landscape') ?? matchMedia('(orientation: landscape)').matches)
  );
}

export function bindPhoneTurn(onTurn: (sideways: boolean) => void) {
  let before = heldSideways();
  const check = () => {
    const now = heldSideways();
    if (now === before) return;
    before = now;
    onTurn(now);
  };
  window.screen.orientation?.addEventListener('change', check);
  window.addEventListener('resize', check);
}
