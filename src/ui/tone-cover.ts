// The dust creature from behind the wrong doors sits on the tone mark, and a smaller
// one hangs below where a dot would be, until the player has chosen a door.
const rim = 'stroke="#1b2140" stroke-width="1.3"';
const creature = `<g ${rim}>
  <g fill="#706186"><rect x="5" y="21.5" width="4.5" height="3.7" rx="1.5"/><rect x="13.5" y="21.5" width="4.5" height="3.7" rx="1.5"/></g>
  <g fill="#b4b2dc"><rect x="4" y="1" width="3.6" height="9" rx="1.7"/><rect x="15.4" y="1.8" width="3.6" height="9" rx="1.7"/></g>
  <rect x="2" y="5.5" width="19" height="17.7" rx="7" fill="#9690b9"/>
</g>
<path d="M2.7 14.5C3 20 6 22.5 11.5 22.5S20 20 20.3 14.5C18 19 15 20 11.5 20S5 19 2.7 14.5Z" fill="#706186"/>
<path d="M6.5 8.3C8 7 10 6.8 12.5 7" fill="none" stroke="#b4b2dc" stroke-width="1.2" stroke-linecap="round"/>
<g fill="#ffe3ac"><rect x="5" y="10" width="5" height="5.5" rx="1.8"/><rect x="13" y="10" width="5" height="5.5" rx="1.8"/></g>
<g fill="#1b2140"><rect x="6.7" y="11.2" width="2" height="3.3" rx=".9"/><rect x="14.3" y="11.2" width="2" height="3.3" rx=".9"/><rect x="10" y="17.5" width="3" height="1.2" rx=".6"/></g>
<g fill="#e88d83"><rect x="3.2" y="16" width="3.3" height="1.9" rx=".9"/><rect x="16.5" y="16" width="3.3" height="1.9" rx=".9"/></g>`;
const mote = `<rect x="1.2" y=".8" width="10.6" height="7.4" rx="3.5" fill="#9690b9" ${rim}/>
<g fill="#ffe3ac"><rect x="3" y="2.8" width="2.7" height="2.9" rx="1"/><rect x="7.3" y="2.8" width="2.7" height="2.9" rx="1"/></g>
<g fill="#1b2140"><circle cx="4.5" cy="4.4" r=".7"/><circle cx="8.5" cy="4.4" r=".7"/></g>`;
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
