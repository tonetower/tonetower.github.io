// Whoever is still deleting letters when the time runs out must stay on the page. The field is
// closed by then, and some browsers take a Backspace outside of a field as "go back".
const FIELDS = 'input, textarea, select, [contenteditable]';
export function guardTyping(doc: Document) {
  doc.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Backspace') return;
      const field = event.target instanceof Element ? event.target.closest(FIELDS) : null;
      if (!field || field.matches(':disabled, :read-only')) event.preventDefault();
    },
    true,
  );
}
