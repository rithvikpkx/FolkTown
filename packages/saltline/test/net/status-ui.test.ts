/**
 * The status screens' cards (status-ui.js) on a small fake DOM: the Reload card a failed join gets
 * for a version or world mismatch, and the close cards' lines and buttons, which follow the close
 * codes and the shared limits.
 */

import { AWAY_TIMEOUT_MS, CloseCode, closeInfo, MAX_PLAYERS } from '@folktown/shared/net';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  durationText,
  hideStatus,
  isStatusCardOpen,
  offerReload,
  showClosed,
} from '../../src/net/status-ui.js';

/** Just enough of an element for status-ui.js: a tree, attributes, classes and listeners. */
class FakeElement {
  tagName: string;
  id = '';
  className = '';
  hidden = false;
  textContent = '';
  tabIndex = 0;
  type = '';
  style = { top: '' };
  children: FakeElement[] = [];
  parentElement: FakeElement | null = null;
  attributes = new Map<string, string>();
  classes = new Set<string>();
  listeners = new Map<string, ((e: unknown) => void)[]>();
  classList = {
    toggle: (name: string, on?: boolean) => {
      const want = on ?? !this.classes.has(name);
      if (want) this.classes.add(name);
      else this.classes.delete(name);
      return want;
    },
    contains: (name: string) => this.classes.has(name),
  };
  constructor(tagName: string) {
    this.tagName = tagName;
  }
  setAttribute(name: string, value: string) {
    this.attributes.set(name, value);
  }
  appendChild(child: FakeElement) {
    child.detach();
    this.children.push(child);
    child.parentElement = this;
    return child;
  }
  prepend(child: FakeElement) {
    child.detach();
    this.children.unshift(child);
    child.parentElement = this;
  }
  detach() {
    const siblings = this.parentElement?.children;
    if (siblings) siblings.splice(siblings.indexOf(this), 1);
    this.parentElement = null;
  }
  addEventListener(type: string, fn: (e: unknown) => void) {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), fn]);
  }
  click() {
    for (const fn of this.listeners.get('click') ?? []) fn({});
  }
  focus() {
    doc.activeElement = this;
  }
  getBoundingClientRect() {
    return { top: 0, bottom: 0, height: 0 };
  }
}

/** @returns the element under `root` with this id, or null. */
function find(root: FakeElement, id: string): FakeElement | null {
  for (const child of root.children) {
    if (child.id === id) return child;
    const hit = find(child, id);
    if (hit) return hit;
  }
  return null;
}

const app = new FakeElement('div');
const doc = {
  body: new FakeElement('body'),
  activeElement: null as FakeElement | null,
  pointerLockElement: null,
  exitPointerLock() {},
  createElement: (tag: string) => new FakeElement(tag),
  getElementById: (id: string) => (id === 'app' ? app : find(app, id)),
};
const reload = vi.fn();

function byId(id: string) {
  const el = find(app, id);
  if (!el) throw new Error(`no #${id}`);
  return el;
}

/** What the card shows, or null: the headline, the note, the visible buttons in order. */
function shownCard() {
  if (byId('net-card').hidden) return null;
  const note = byId('net-card-p');
  const visible = (byId('net-card-back').parentElement?.children ?? []).filter((b) => !b.hidden);
  return {
    title: byId('net-card-h').textContent,
    note: note.hidden ? '' : note.textContent,
    buttons: visible.map((b) => b.textContent),
    primary: visible.filter((b) => b.classes.has('primary')).map((b) => b.textContent),
  };
}

beforeAll(() => {
  vi.stubGlobal('document', doc);
  vi.stubGlobal('location', { reload });
});

afterAll(() => {
  vi.unstubAllGlobals();
});

beforeEach(() => {
  hideStatus();
  reload.mockClear();
});

describe('offerReload', () => {
  it('shows the Reload card for a version or world mismatch', () => {
    for (const code of [CloseCode.VERSION_MISMATCH, CloseCode.WORLD_MISMATCH]) {
      hideStatus();
      expect(offerReload(code)).toBe(true);
      expect(isStatusCardOpen()).toBe(true);
      expect(shownCard()).toEqual({
        title: closeInfo(code).message,
        note: 'Reload the page to get it. If this card comes back, wait a minute and reload.',
        buttons: ['Reload', 'Back to title'],
        primary: ['Reload'],
      });
      expect(doc.activeElement).toBe(byId('net-card-retry'));
    }
  });

  it("reloads the page from the card's Reload", () => {
    offerReload(CloseCode.WORLD_MISMATCH);
    byId('net-card-retry').click();
    expect(reload).toHaveBeenCalledTimes(1);
    expect(isStatusCardOpen()).toBe(false);
  });

  it('leaves the card closed for any other failure', () => {
    const codes = [
      CloseCode.BAD_HELLO,
      CloseCode.TAKEOVER,
      CloseCode.ROOM_FULL,
      CloseCode.ROOM_NOT_FOUND,
      CloseCode.SERVER_FULL,
      1006,
      0,
      -1,
    ];
    for (const code of codes) {
      expect(offerReload(code)).toBe(false);
      expect(isStatusCardOpen()).toBe(false);
    }
  });
});

describe('showClosed', () => {
  it('builds the room-full and away lines from the shared limits', () => {
    showClosed(CloseCode.ROOM_FULL);
    expect(shownCard()).toEqual({
      title: 'That room is full',
      note: `All ${MAX_PLAYERS} seats are taken. Quick Play finds a room with space.`,
      buttons: ['Quick Play', 'Back to title'],
      primary: ['Quick Play'],
    });
    showClosed(CloseCode.AWAY_TOO_LONG);
    expect(shownCard()).toEqual({
      title: 'Removed for inactivity',
      note: `Your seat sent nothing for ${durationText(AWAY_TIMEOUT_MS)}.`,
      buttons: ['Rejoin', 'Back to title'],
      primary: ['Rejoin'],
    });
  });

  it('gives the takeover card only Back to title, and server full Try again', () => {
    showClosed(CloseCode.TAKEOVER);
    expect(shownCard()).toEqual({
      title: 'Playing in another tab',
      note: 'Your seat is now playing in another tab or window.',
      buttons: ['Back to title'],
      primary: ['Back to title'],
    });
    showClosed(CloseCode.SERVER_FULL);
    expect(shownCard()?.buttons).toEqual(['Try again', 'Back to title']);
    expect(shownCard()?.primary).toEqual(['Try again']);
  });

  it('has a detail line for every code that ends the session', () => {
    const ending = Object.values(CloseCode).filter((code) =>
      ['none', 'quick-play'].includes(closeInfo(code).action),
    );
    expect(ending.length).toBeGreaterThan(5);
    for (const code of ending) {
      showClosed(code);
      expect(shownCard()?.note, closeInfo(code).name).toMatch(/\S/);
    }
  });

  it('shows a banner, not a card, for closes that reload or reconnect', () => {
    for (const code of [CloseCode.VERSION_MISMATCH, CloseCode.SERVER_RESTART, 1006]) {
      showClosed(code);
      expect(isStatusCardOpen()).toBe(false);
      expect(byId('net-status').hidden).toBe(false);
      expect(byId('net-status').children[1]?.textContent).toBe(closeInfo(code).message);
    }
  });
});

describe('durationText', () => {
  it('says whole minutes in minutes and anything else in seconds', () => {
    expect(durationText(120_000)).toBe('2 minutes');
    expect(durationText(60_000)).toBe('1 minute');
    expect(durationText(90_000)).toBe('90 seconds');
    expect(durationText(1000)).toBe('1 second');
    expect(durationText(0)).toBe('0 seconds');
  });
});
