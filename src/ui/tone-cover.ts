// The little Nian from behind the wrong doors sits on the tone mark, and a smaller one
// hangs below where a dot would be, until the player has chosen a door.
const rim = 'stroke="#1b2140" stroke-width="1.3"';
const MANE = ['#ff9a6c', '#ffc46c', '#ef6f5e'];
const curls = Array.from({ length: 10 }, (_, k) => {
  const turn = Math.PI * (0.8 + k * 0.155);
  const [x, y] = [11.5 + Math.cos(turn) * 7.4, 15.4 + Math.sin(turn) * 7];
  return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.1" fill="${MANE[k % 3]}"/>`;
}).join('');
const creature = `<g ${rim}>${curls}
  <g fill="#ffd98a"><rect x="6.1" y="1.6" width="3" height="8" rx="1.4"/><rect x="13.9" y="1.6" width="3" height="8" rx="1.4"/></g>
  <ellipse cx="11.5" cy="16.2" rx="7.9" ry="7.1" fill="#8d7fd0"/>
</g>
<ellipse cx="11.5" cy="20" rx="5.2" ry="2.8" fill="#b3a5ea"/>
<path d="M7 11.6C9 10.3 14 10.3 16 11.6" fill="none" stroke="#b3a5ea" stroke-width="1.2" stroke-linecap="round"/>
<g fill="#fff6dc"><rect x="6.2" y="12.9" width="3.9" height="4.4" rx="1.6"/><rect x="12.9" y="12.9" width="3.9" height="4.4" rx="1.6"/></g>
<g fill="#1b2140"><rect x="7.7" y="13.9" width="1.8" height="2.9" rx=".8"/><rect x="13.5" y="13.9" width="1.8" height="2.9" rx=".8"/><rect x="9.4" y="20.6" width="4.2" height=".9" rx=".4"/></g>
<rect x="10" y="18" width="3" height="1.5" rx=".7" fill="#ef6f5e"/>
<g fill="#ff9f9a"><rect x="4.6" y="17.9" width="2.4" height="1.5" rx=".7"/><rect x="16" y="17.9" width="2.4" height="1.5" rx=".7"/></g>`;
const mote = `<g ${rim}><circle cx="2.7" cy="4.4" r="1.9" fill="#ffc46c"/><circle cx="10.3" cy="4.4" r="1.9" fill="#ff9a6c"/>
<rect x="2.3" y=".9" width="8.4" height="7.2" rx="3.3" fill="#8d7fd0"/></g>
<g fill="#fff6dc"><rect x="3.6" y="2.8" width="2.4" height="2.8" rx="1"/><rect x="7" y="2.8" width="2.4" height="2.8" rx="1"/></g>
<g fill="#1b2140"><circle cx="5" cy="4.4" r=".7"/><circle cx="8" cy="4.4" r=".7"/></g>`;
// The covers stand inside words, so the line breaks above must not reach the page as text.
const sprite = (name: string, box: string, shapes: string) =>
  `<svg class="tone-cover-${name}" viewBox="0 0 ${box}">${shapes.replace(/\n\s*/g, '')}</svg>`;

export const toneCoverMarkup = (leaving = false) =>
  '<span class="tone-cover' +
  (leaving ? ' is-leaving' : '') +
  '" aria-hidden="true">' +
  sprite('top', '23 26', creature) +
  sprite('bottom', '13 9', mote) +
  '</span>';
