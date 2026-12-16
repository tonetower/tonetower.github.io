import { test } from 'vitest';
import { assert } from 'vitest';
import { bindMapNavigation } from '../../src/ui/map-navigation.ts';

import type { Destination } from '../../src/types.ts';
import { afterEach, vi } from 'vitest';
afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});
function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  parent: HTMLElement,
  attributes: Record<string, string> = {},
) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  parent.append(node);
  return node;
}
function harness(initial: Destination = 'tone', destinations?: Destination[]) {
  const container = element('main', document.body);
  const cards = Object.fromEntries(
    ['tone', 'rail'].map((value) => [
      value,
      element('button', container, { 'data-mode-card': '', 'data-destination': value }),
    ]),
  );
  let selected = initial,
    blocked = false;
  const calls: string[][] = [];
  const add = vi.spyOn(document, 'addEventListener'),
    remove = vi.spyOn(document, 'removeEventListener');
  const cleanup = bindMapNavigation({
    document,
    container,
    getDestination: () => selected,
    onSelect(value) {
      selected = value;
      calls.push(['select', value]);
    },
    onStart: () => calls.push(['start', selected]),
    isBlocked: () => blocked,
    destinations,
  });
  return {
    document,
    container,
    cards,
    calls,
    cleanup,
    add,
    remove,
    get selected() {
      return selected;
    },
    block(value: boolean) {
      blocked = value;
    },
    key(
      key: string,
      target: HTMLElement = document.body,
      extra: KeyboardEventInit & { defaultPrevented?: boolean } = {},
    ) {
      const event = new KeyboardEvent('keydown', {
        key,
        bubbles: true,
        cancelable: true,
        ...extra,
      });
      if (extra.defaultPrevented) event.preventDefault();
      target.dispatchEvent(event);
      return event;
    },
  };
}
test('all arrow keys navigate spatial mode order, wrap, and focus without scrolling', () => {
  const h = harness();
  const focus = vi.spyOn(HTMLElement.prototype, 'focus');
  for (const [key, value] of [
    ['ArrowLeft', 'rail'],
    ['ArrowUp', 'tone'],
    ['ArrowRight', 'rail'],
    ['ArrowDown', 'tone'],
  ]) {
    assert.equal(h.key(key).defaultPrevented, true);
    assert.equal(h.selected, value);
    assert.equal(document.activeElement, h.cards[value]);
    assert.deepEqual(focus.mock.calls.at(-1), [{ preventScroll: true }]);
  }
  h.key('End');
  assert.equal(h.selected, 'rail');
  h.key('Home');
  assert.equal(h.selected, 'tone');
  h.cleanup();
});

test('Enter starts immediately, ignores repeats, and activates a mode reached with Tab', () => {
  const h = harness();
  assert.equal(h.key('Enter').defaultPrevented, true);
  assert.deepEqual(h.calls, [['start', 'tone']]);
  assert.equal(h.key('Enter', h.document.body, { repeat: true }).defaultPrevented, false);
  assert.equal(h.calls.length, 1);
  const label = element('span', h.cards.rail);
  assert.equal(h.key('Enter', label).defaultPrevented, true);
  assert.deepEqual(h.calls.slice(1), [
    ['select', 'rail'],
    ['start', 'rail'],
  ]);
  h.cleanup();
});

test('map buttons and noninteractive content accept shortcuts within the home view', () => {
  const h = harness(),
    mapButton = element('button', h.container, { 'data-destination': 'rail' });
  assert.equal(h.key('ArrowRight', element('small', mapButton)).defaultPrevented, true);
  assert.equal(h.selected, 'rail');
  assert.equal(h.key('ArrowLeft', element('h1', h.container)).defaultPrevented, true);
  assert.equal(h.selected, 'tone');
  assert.equal(h.key('ArrowLeft', h.container).defaultPrevented, true);
  assert.equal(h.selected, 'rail');
  assert.equal(h.key('Enter', h.document.documentElement).defaultPrevented, true);
  assert.deepEqual(h.calls.at(-1), ['start', 'rail']);
  h.cleanup();
});

test('native controls, editable text and controls outside the map keep their keys', () => {
  const h = harness(),
    header = element('header', h.document.body);
  const editable = element('div', h.container, { contenteditable: '' });
  const inheritedEditable = element('span', editable);
  assert.ok(inheritedEditable.isContentEditable);
  const controls = [
    element('a', header),
    element('button', header, { 'data-destination': 'rail' }),
    element('a', h.container),
    element('button', h.container, { 'data-difficulty': 'easy' }),
    element('button', h.container, { id: 'start-adventure' }),
    element('input', h.container),
    element('textarea', h.container),
    element('select', h.container),
    element('summary', h.container),
    element('div', h.container, { role: 'button' }),
    inheritedEditable,
    element('section', h.document.body),
  ];
  for (const control of controls)
    for (const key of ['ArrowRight', 'Enter']) {
      assert.equal(h.key(key, control).defaultPrevented, false, control.tagName + ' keeps ' + key);
    }
  assert.deepEqual(h.calls, []);
  h.cleanup();
});

test('dialogs, IME, modifiers, prevented events and unrelated keys never navigate or start', () => {
  const h = harness();
  for (const extra of [
    { isComposing: true },
    { ctrlKey: true },
    { metaKey: true },
    { altKey: true },
    { shiftKey: true },
    { defaultPrevented: true },
  ]) {
    h.key('ArrowRight', h.document.body, extra);
    h.key('Enter', h.cards.rail, extra);
  }
  h.key('Tab');
  h.key('Escape');
  h.key(' ');
  h.block(true);
  h.key('ArrowRight');
  h.key('Enter');
  assert.deepEqual(h.calls, []);
  h.block(false);
  h.key('ArrowRight');
  assert.equal(h.selected, 'rail');
  h.cleanup();
});

test('disabled destinations do not handle keys and cleanup removes the document listener', () => {
  const h = harness();
  h.cards.rail.disabled = true;
  h.key('ArrowRight', h.cards.rail);
  h.key('Enter', h.cards.rail);
  assert.deepEqual(h.calls, []);
  const listener = h.add.mock.calls.find(([type]) => type === 'keydown')?.[1];
  assert.ok(listener);
  h.cleanup();
  h.cleanup();
  assert.ok(h.remove.mock.calls.some(([, fn]) => fn === listener));
  h.key('ArrowRight');
  h.key('Enter');
  assert.deepEqual(h.calls, []);
});

test('one-game profiles never navigate into an unsupported destination', () => {
  const h = harness('tone', ['tone']);
  for (const key of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End']) {
    h.key(key);
    assert.equal(h.selected, 'tone');
  }
  const count = h.calls.length;
  h.key('Enter', h.cards.rail);
  assert.equal(h.calls.length, count);
  h.key('Enter');
  assert.deepEqual(h.calls.at(-1), ['start', 'tone']);
  h.cleanup();
});
