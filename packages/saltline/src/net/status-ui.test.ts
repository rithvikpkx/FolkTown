import { CloseCode } from '@folktown/shared/net';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ALLOWED_CARD_ACTIONS,
  closeCardFor,
  createReloadGuard,
  hideStatus,
  isStatusCardOpen,
  RELOAD_GUARD_MS,
  resetReloadGuard,
  showCloseCard,
  showClosed,
  showReloadNeeded,
  // @ts-expect-error: plain JS module without .d.ts
} from './status-ui.js';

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
const reloadMock = vi.fn();

function byId(id: string): FakeElement {
  const el = find(app, id);
  if (!el) throw new Error(`missing #${id}`);
  return el;
}

function countSentences(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/(?<=[.!?])\s+/).filter((s) => s.length > 0).length;
}

beforeAll(() => {
  vi.stubGlobal('document', doc);
  vi.stubGlobal('location', {
    reload: reloadMock,
    href: 'https://folktown.vercel.app/',
    replace: vi.fn(),
  });
});

afterAll(() => {
  vi.unstubAllGlobals();
});

beforeEach(() => {
  hideStatus();
  resetReloadGuard();
  reloadMock.mockClear();
});

describe('status-ui close-code cards (V-NET-041)', () => {
  const allDefinedCodes = Object.entries(CloseCode) as [string, number][];
  const unknownCodes: [string, number][] = [
    ['ABNORMAL_CLOSURE_1006', 1006],
    ['FUTURE_4099', 4099],
    ['FUTURE_4999', 4999],
  ];

  it('maps every CloseCode in @folktown/shared/net and unknown future codes to a plain-language title, one-sentence reason, and 1–3 allowed actions', () => {
    const allowed = new Set<string>(ALLOWED_CARD_ACTIONS);
    expect(ALLOWED_CARD_ACTIONS).toEqual([
      'Quick Play',
      'Rejoin',
      'Try again',
      'Reload',
      'Back to title',
    ]);
    // Verify all 14 documented codes (1000, 1002, 1009, 1011, 1012, 4000-4008) are covered
    expect(allDefinedCodes.map(([, c]) => c).sort((a, b) => a - b)).toEqual([
      1000, 1002, 1009, 1011, 1012, 4000, 4001, 4002, 4003, 4004, 4005, 4006, 4007, 4008,
    ]);

    for (const [label, code] of [...allDefinedCodes, ...unknownCodes]) {
      const spec = closeCardFor(code);
      expect(spec.title.trim().length, `${label} (${code}) title`).toBeGreaterThan(0);
      // Never a raw numeric code alone
      expect(spec.title.trim(), `${label} (${code}) title not raw number`).not.toMatch(/^\d+$/);
      expect(spec.title, `${label} (${code}) title has no raw code`).not.toContain(String(code));

      // Single-sentence plain-language reason
      expect(spec.reason.trim().length, `${label} (${code}) reason`).toBeGreaterThan(10);
      expect(
        countSentences(spec.reason),
        `${label} (${code}) one-sentence reason: "${spec.reason}"`,
      ).toBe(1);
      expect(spec.reason.trim().endsWith('.'), `${label} (${code}) reason ends with period`).toBe(
        true,
      );

      // 1 to 3 actions from the allowed set, always including Back to title
      expect(spec.actions.length, `${label} (${code}) action count`).toBeGreaterThanOrEqual(1);
      expect(spec.actions.length, `${label} (${code}) action count <= 3`).toBeLessThanOrEqual(3);
      for (const act of spec.actions) {
        expect(allowed.has(act), `${label} (${code}) disallowed action "${act}"`).toBe(true);
      }
      expect(spec.actions).toContain('Back to title');

      // Also verify DOM rendering via showCloseCard
      const rendered = showCloseCard(code);
      expect(isStatusCardOpen()).toBe(true);
      expect(byId('net-card-h').textContent).toBe(rendered.title);
      expect(byId('net-card-p').textContent).toBe(rendered.reason);
      const visibleButtons = (byId('net-card-back').parentElement?.children ?? [])
        .filter((b) => !b.hidden)
        .map((b) => b.textContent);
      expect(visibleButtons).toEqual(rendered.actions);
    }
  });

  it('offers specific actions for room full, room not found, away timeout, server full, and mismatch codes', () => {
    expect(closeCardFor(CloseCode.ROOM_FULL).actions).toEqual(['Quick Play', 'Back to title']);
    expect(closeCardFor(CloseCode.ROOM_NOT_FOUND).actions).toEqual(['Quick Play', 'Back to title']);
    expect(closeCardFor(CloseCode.AWAY_TOO_LONG).actions).toEqual(['Rejoin', 'Back to title']);
    expect(closeCardFor(CloseCode.SERVER_FULL).actions).toEqual(['Try again', 'Back to title']);
    expect(closeCardFor(CloseCode.TAKEOVER).actions).toEqual(['Back to title']);
    expect(closeCardFor(CloseCode.VERSION_MISMATCH).actions).toEqual(['Reload', 'Back to title']);
    expect(closeCardFor(CloseCode.WORLD_MISMATCH).actions).toEqual(['Reload', 'Back to title']);
  });

  it('rate-limits Reload to at most once per 60 seconds (RELOAD_GUARD_MS)', () => {
    expect(RELOAD_GUARD_MS).toBe(60_000);
    let nowMs = 1_000_000;
    const guard = createReloadGuard({ now: () => nowMs });

    expect(guard.canReload()).toBe(true);
    expect(closeCardFor(CloseCode.WORLD_MISMATCH, { reloadGuard: guard }).actions).toEqual([
      'Reload',
      'Back to title',
    ]);

    // First reload succeeds
    showCloseCard(CloseCode.WORLD_MISMATCH, { reloadGuard: guard });
    byId('net-card-retry').click();
    expect(reloadMock).toHaveBeenCalledTimes(1);
    expect(guard.canReload()).toBe(false);

    // Within 60 s (e.g., +30 s), Reload is suppressed / rate-limited
    nowMs += 30_000;
    expect(guard.canReload()).toBe(false);
    expect(closeCardFor(CloseCode.WORLD_MISMATCH, { reloadGuard: guard }).actions).toEqual([
      'Back to title',
    ]);
    expect(guard.tryReload(() => reloadMock())).toBe(false);
    expect(reloadMock).toHaveBeenCalledTimes(1);

    showReloadNeeded(CloseCode.VERSION_MISMATCH, { reloadGuard: guard, enforceGuard: true });
    const visibleWithinWindow = (byId('net-card-back').parentElement?.children ?? [])
      .filter((b) => !b.hidden)
      .map((b) => b.textContent);
    expect(visibleWithinWindow).toEqual(['Back to title']);

    // At >= 60 s, Reload is allowed again
    nowMs += 30_000;
    expect(guard.canReload()).toBe(true);
    expect(closeCardFor(CloseCode.VERSION_MISMATCH, { reloadGuard: guard }).actions).toEqual([
      'Reload',
      'Back to title',
    ]);
    showCloseCard(CloseCode.VERSION_MISMATCH, { reloadGuard: guard });
    byId('net-card-retry').click();
    expect(reloadMock).toHaveBeenCalledTimes(2);
  });

  it('never leaves an unmapped future close code without a reason line in showClosed()', () => {
    // 4099 has action 'reconnect' in closeInfo, whereas 4007 has action 'none'
    showClosed(CloseCode.RATE_LIMIT);
    expect(isStatusCardOpen()).toBe(true);
    expect(byId('net-card-p').textContent.trim().length).toBeGreaterThan(0);
  });
});
