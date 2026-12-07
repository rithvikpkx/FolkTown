/**
 * CPU unit & DOM tests for FolkTown HUD overlays (`V-UI-020`, `V-UI-023`, `V-UI-024`, `V-UI-028`,
 * `V-UI-029`, `V-UI-030`).
 */

import { describe, expect, it, vi } from 'vitest';
// @ts-expect-error: untyped JS module under test
import * as hud from './hud-overlays.js';

class FakeElement {
  tagName: string;
  id = '';
  hidden = false;
  type = '';
  style: Record<string, string> = { width: '' };
  children: FakeElement[] = [];
  parentElement: FakeElement | null = null;
  attributes = new Map<string, string>();
  classes = new Set<string>();
  listeners = new Map<string, Array<(ev: unknown) => void>>();
  private ownText = '';

  classList = {
    toggle: (name: string, force?: boolean): boolean => {
      const want = force ?? !this.classes.has(name);
      if (want) this.classes.add(name);
      else this.classes.delete(name);
      return want;
    },
    contains: (name: string): boolean => this.classes.has(name),
    add: (...names: string[]): void => {
      for (const n of names) this.classes.add(n);
    },
    remove: (...names: string[]): void => {
      for (const n of names) this.classes.delete(n);
    },
  };

  constructor(tagName: string) {
    this.tagName = tagName.toLowerCase();
  }

  get textContent(): string {
    if (this.children.length === 0) return this.ownText;
    return this.children.map((c) => c.textContent).join('');
  }

  set textContent(value: string) {
    this.replaceChildren();
    this.ownText = String(value);
  }

  setAttribute(name: string, value: string): void {
    this.attributes.set(name, String(value));
  }

  getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null;
  }

  appendChild(child: FakeElement): FakeElement {
    child.detach();
    this.children.push(child);
    child.parentElement = this;
    return child;
  }

  removeChild(child: FakeElement): FakeElement {
    const idx = this.children.indexOf(child);
    if (idx >= 0) {
      this.children.splice(idx, 1);
      child.parentElement = null;
    }
    return child;
  }

  replaceChildren(...next: FakeElement[]): void {
    for (const c of this.children) c.parentElement = null;
    this.children = [];
    for (const c of next) this.appendChild(c);
  }

  detach(): void {
    if (this.parentElement) {
      this.parentElement.removeChild(this);
    }
  }

  addEventListener(type: string, fn: (ev: unknown) => void): void {
    const list = this.listeners.get(type) ?? [];
    list.push(fn);
    this.listeners.set(type, list);
  }

  dispatch(type: string, ev: unknown = {}): void {
    for (const fn of this.listeners.get(type) ?? []) fn(ev);
  }

  click(): void {
    this.dispatch('click', {});
  }

  findAllByClass(className: string): FakeElement[] {
    const found: FakeElement[] = [];
    for (const child of this.children) {
      if (child.classes.has(className)) found.push(child);
      found.push(...child.findAllByClass(className));
    }
    return found;
  }
}

function createFakeDoc() {
  const body = new FakeElement('body');
  return {
    body,
    createElement: (tag: string) => new FakeElement(tag),
  };
}

describe('V-UI-020 · Connection quality indicator & 6 s reconnect banner', () => {
  it('shows and hides the warning icon at exact thresholds (RTT > 250 ms, loss > 5%, gap > 250 ms), shows numbers on hover/F3, and swaps to banner after 6 s of silence', () => {
    const doc = createFakeDoc();
    const netHud = hud.createConnectionQualityHud(doc);

    // Offline / single-player: never visible even with bad stats
    netHud.update({
      isOnline: false,
      rttMs: 500,
      lossPct: 20,
      snapshotGapMs: 800,
      silenceMs: 9000,
    });
    expect(netHud.iconEl.hidden).toBe(true);
    expect(netHud.bannerEl.hidden).toBe(true);

    // Online exactly at thresholds (250 ms RTT, 5% loss, 250 ms gap): hidden
    netHud.update({
      isOnline: true,
      rttMs: 250,
      lossPct: 5,
      snapshotGapMs: 250,
      silenceMs: 0,
      f3Open: false,
    });
    expect(netHud.iconEl.hidden).toBe(true);
    expect(netHud.numbersEl.hidden).toBe(true);
    expect(netHud.bannerEl.hidden).toBe(true);

    // RTT > 250 ms (251 ms): icon shows; numbers stay hidden until hover or F3
    netHud.update({ isOnline: true, rttMs: 251, lossPct: 0, snapshotGapMs: 33, silenceMs: 0 });
    expect(netHud.iconEl.hidden).toBe(false);
    expect(netHud.numbersEl.hidden).toBe(true);

    // Hovering icon reveals numeric readout
    netHud.iconEl.dispatch('mouseenter');
    expect(netHud.numbersEl.hidden).toBe(false);
    expect(netHud.numbersEl.textContent).toContain('251 ms');
    netHud.iconEl.dispatch('mouseleave');
    expect(netHud.numbersEl.hidden).toBe(true);

    // Loss > 5% (5.1%): icon shows; F3 shows numbers without hover
    netHud.update({
      isOnline: true,
      rttMs: 40,
      lossPct: 5.1,
      snapshotGapMs: 33,
      silenceMs: 0,
      f3Open: true,
    });
    expect(netHud.iconEl.hidden).toBe(false);
    expect(netHud.numbersEl.hidden).toBe(false);
    expect(netHud.numbersEl.textContent).toContain('5.1%');

    // Snapshot gap > 250 ms (251 ms)
    netHud.update({
      isOnline: true,
      rttMs: 40,
      lossPct: 0,
      snapshotGapMs: 251,
      silenceMs: 0,
      f3Open: false,
    });
    expect(netHud.iconEl.hidden).toBe(false);

    // Silence just under 6 s (5,999 ms) keeps icon, hides banner
    netHud.update({
      isOnline: true,
      rttMs: 300,
      lossPct: 0,
      snapshotGapMs: 300,
      silenceMs: 5999,
      reconnectAttempt: 2,
    });
    expect(netHud.iconEl.hidden).toBe(false);
    expect(netHud.bannerEl.hidden).toBe(true);

    // Silence >= 6,000 ms replaces icon with centred "Connection lost — reconnecting" banner + attempt counter
    netHud.update({
      isOnline: true,
      rttMs: 300,
      lossPct: 0,
      snapshotGapMs: 300,
      silenceMs: 6000,
      reconnectAttempt: 3,
    });
    expect(netHud.iconEl.hidden).toBe(true);
    expect(netHud.bannerEl.hidden).toBe(false);
    expect(netHud.bannerEl.textContent).toContain('Connection lost — reconnecting');
    expect(netHud.bannerEl.textContent).toContain('3');
    expect(netHud.bannerEl.getAttribute('data-attempt')).toBe('3');
  });
});

describe('V-UI-023 · Interaction prompts', () => {
  it('displays only the nearest usable candidate with the remapped binding glyph and hides within <= 100 ms of leaving range', () => {
    const doc = createFakeDoc();
    let interactGlyph = 'E';
    const promptHud = hud.createInteractionPromptHud(doc, {
      getBindingGlyph: (action: string) => (action === 'interact' ? interactGlyph : '?'),
      fadeOutMs: 60,
    });

    // Place a pickup at 1.7 m and a door at 0.9 m: only the nearer door prompt shows.
    promptHud.update([
      { id: 'pickup-1', kind: 'pickup', distanceM: 1.7 },
      { id: 'door-1', kind: 'door', distanceM: 0.9 },
    ]);
    expect(promptHud.promptEl.hidden).toBe(false);
    expect(promptHud.promptEl.textContent).toBe('[E] Open door');
    expect(promptHud.promptEl.getAttribute('data-target-id')).toBe('door-1');

    // Remap interact binding from E -> F: prompt updates immediately to "[F] Open door"
    interactGlyph = 'F';
    promptHud.refreshGlyph();
    expect(promptHud.promptEl.textContent).toBe('[F] Open door');

    // Step closer to the pickup (0.6 m vs door 1.4 m): switches to pickup
    promptHud.update([
      { id: 'pickup-1', kind: 'pickup', distanceM: 0.6 },
      { id: 'door-1', kind: 'door', distanceM: 1.4 },
    ]);
    expect(promptHud.promptEl.textContent).toBe('[F] Pick up');

    // Leave range (> 2.0 m): disappears within <= 100 ms
    promptHud.update([{ id: 'pickup-1', kind: 'pickup', distanceM: 2.5 }], { dtMs: 30 });
    promptHud.advance(70); // total 100 ms
    expect(promptHud.promptEl.hidden).toBe(true);
    expect(promptHud.promptEl.textContent).toBe('');
  });
});

describe('V-UI-024 · Teammate & opponent nameplates', () => {
  it('shows teammates within 120 m (hidden at 130 m) and opponents only in direct LOS within 40 m (hidden when occluded or at 50 m)', () => {
    const doc = createFakeDoc();
    const viewer = { id: 0, team: 0 };

    // Teammate at 100 m -> visible with team colour and health bar
    const mate100 = hud.evaluateNameplateVisibility(viewer, {
      id: 1,
      name: 'Boilermaker1',
      team: 0,
      distanceM: 100,
      hasDirectLineOfSight: false, // teammates show even behind walls within 120 m
    });
    expect(mate100.visible).toBe(true);
    expect(mate100.showHealthBar).toBe(true);
    expect(mate100.teamInfo?.name).toBe('Old Gold');

    // Teammate at 130 m -> hidden
    const mate130 = hud.evaluateNameplateVisibility(viewer, {
      id: 2,
      name: 'Boilermaker2',
      team: 0,
      distanceM: 130,
      hasDirectLineOfSight: true,
    });
    expect(mate130.visible).toBe(false);

    // Opponent at 30 m in direct line of sight -> visible
    const enemy30Clear = hud.evaluateNameplateVisibility(viewer, {
      id: 3,
      name: 'Rival1',
      team: 1,
      distanceM: 30,
      hasDirectLineOfSight: true,
    });
    expect(enemy30Clear.visible).toBe(true);

    // Opponent at 30 m occluded behind wall -> NEVER visible
    const enemy30Occluded = hud.evaluateNameplateVisibility(viewer, {
      id: 4,
      name: 'Rival2',
      team: 1,
      distanceM: 30,
      hasDirectLineOfSight: false,
    });
    expect(enemy30Occluded.visible).toBe(false);

    // Opponent at 50 m in direct line of sight -> hidden (> 40 m)
    const enemy50Clear = hud.evaluateNameplateVisibility(viewer, {
      id: 5,
      name: 'Rival3',
      team: 1,
      distanceM: 50,
      hasDirectLineOfSight: true,
    });
    expect(enemy50Clear.visible).toBe(false);

    // Verify DOM rendering reflects visibility, team colour, and teammate health bar
    const domContainer = hud.updateNameplatesDom(doc, viewer, [
      { id: 1, name: 'Boilermaker1', team: 0, health: 75, maxHealth: 100, distanceM: 100 },
      {
        id: 4,
        name: 'Rival2',
        team: 1,
        health: 100,
        maxHealth: 100,
        distanceM: 30,
        hasDirectLineOfSight: false,
      },
      {
        id: 3,
        name: 'Rival1',
        team: 1,
        health: 80,
        maxHealth: 100,
        distanceM: 30,
        hasDirectLineOfSight: true,
      },
    ]);
    expect(domContainer.children[0]?.hidden).toBe(false);
    expect(domContainer.children[0]?.findAllByClass('ft-nameplate-health')).toHaveLength(1);
    expect(domContainer.children[1]?.hidden).toBe(true);
    expect(domContainer.children[2]?.hidden).toBe(false);
    expect(domContainer.children[2]?.findAllByClass('ft-nameplate-health')).toHaveLength(0);
  });
});

describe('V-UI-028 · Kill feed', () => {
  it('keeps at most the latest 5 of 7 kill events, expires entries after 5 s, renders tags, and highlights local-player entries', () => {
    const doc = createFakeDoc();
    const feed = hud.createKillFeedHud(doc, { localPlayerId: 'p-local' });

    const events = [
      {
        killerId: 'p1',
        killerName: 'A1',
        killerTeam: 0,
        victimId: 'p2',
        victimName: 'B1',
        victimTeam: 1,
        weapon: 'M4A1',
        at: 100,
      },
      {
        killerId: 'p2',
        killerName: 'B1',
        killerTeam: 1,
        victimId: 'p3',
        victimName: 'A2',
        victimTeam: 0,
        weapon: 'AKM',
        at: 300,
      },
      {
        killerId: 'p-local',
        killerName: 'You',
        killerTeam: 0,
        victimId: 'p4',
        victimName: 'B2',
        victimTeam: 1,
        weapon: 'M24',
        headshot: true,
        wallbang: true,
        at: 1000,
      },
      {
        killerId: 'p5',
        killerName: 'A3',
        killerTeam: 0,
        victimId: 'p6',
        victimName: 'B3',
        victimTeam: 1,
        weapon: 'Sedan',
        vehicle: true,
        at: 1500,
      },
      {
        killerId: 'p7',
        killerName: 'B4',
        killerTeam: 1,
        victimId: 'p8',
        victimName: 'A4',
        victimTeam: 0,
        weapon: 'C4',
        destruction: true,
        at: 2000,
      },
      {
        killerId: 'p9',
        killerName: 'A5',
        killerTeam: 0,
        victimId: 'p-local',
        victimName: 'You',
        victimTeam: 0,
        weapon: 'M17',
        at: 2500,
      },
      {
        killerId: 'p10',
        killerName: 'B5',
        killerTeam: 1,
        victimId: 'p11',
        victimName: 'A6',
        victimTeam: 0,
        weapon: 'MP5',
        at: 3000,
      },
    ];

    for (const ev of events) {
      feed.pushKill(ev, ev.at);
    }

    // Only the latest 5 entries (indices 2..6) remain
    expect(feed.rootEl.children).toHaveLength(5);
    const rows = feed.rootEl.children;
    expect(rows[0]?.textContent).toBe('You · M24 · B2 [HEADSHOT] [wallbang]');
    expect(rows[1]?.textContent).toBe('A3 · Sedan · B3 [vehicle]');
    expect(rows[2]?.textContent).toBe('B4 · C4 · A4 [destruction]');
    expect(rows[3]?.textContent).toBe('A5 · M17 · You');
    expect(rows[4]?.textContent).toBe('B5 · MP5 · A6');

    // Local-player highlight class applies when local player is killer OR victim, and nowhere else
    expect(rows[0]?.classList.contains('ft-killfeed-local')).toBe(true);
    expect(rows[1]?.classList.contains('ft-killfeed-local')).toBe(false);
    expect(rows[2]?.classList.contains('ft-killfeed-local')).toBe(false);
    expect(rows[3]?.classList.contains('ft-killfeed-local')).toBe(true);
    expect(rows[4]?.classList.contains('ft-killfeed-local')).toBe(false);

    // Expire entries after 5,000 ms (at t = 6,600 ms, entries created at 1000 and 1500 expire)
    feed.tick(6600);
    expect(feed.rootEl.children).toHaveLength(3);
    expect(feed.rootEl.children[0]?.textContent).toContain('B4 · C4 · A4');

    // At t = 8,100 ms, all entries have exceeded 5 s TTL
    feed.tick(8100);
    expect(feed.rootEl.children).toHaveLength(0);
  });
});

describe('V-UI-029 · 16-player Tab scoreboard', () => {
  it('opens within one frame on Tab, renders all columns + BOT tags + descending score order + team totals for 16 players, and shows Mute/Report online only', () => {
    const doc = createFakeDoc();
    const muted: unknown[] = [];
    const reported: unknown[] = [];

    const players16 = Array.from({ length: 16 }, (_, idx) => ({
      id: idx + 1,
      name: idx % 3 === 0 ? `Bot_${idx + 1}` : `Human_${idx + 1}`,
      avatarUrl: `/avatars/preset-${idx % 10}.png`,
      team: idx % 2,
      kills: (idx * 3) % 14,
      deaths: (idx * 2) % 9,
      assists: idx % 6,
      score: ((idx * 137 + 50) % 1000) + idx, // distinct scores across 16 seats
      pingMs: idx % 3 === 0 ? 0 : 24 + idx * 3,
      isBot: idx % 3 === 0,
    }));

    // 1. Online scoreboard
    const sbOnline = hud.createScoreboardHud(doc, {
      isOnline: true,
      isTeamMode: true,
      onMute: (id: unknown) => muted.push(id),
      onReport: (id: unknown) => reported.push(id),
    });
    sbOnline.update({ rows: players16 });

    expect(sbOnline.isOpen()).toBe(false);
    const preventDefault = vi.fn();
    sbOnline.handleKeyDown({ key: 'Tab', preventDefault });
    expect(preventDefault).toHaveBeenCalledTimes(1);
    expect(sbOnline.isOpen()).toBe(true); // Opens synchronously in the same frame

    const renderedRows = sbOnline.rowsContainerEl.children;
    expect(renderedRows).toHaveLength(16);

    // Verify strictly descending score order
    const renderedScores = renderedRows.map((r: FakeElement) =>
      Number(r.getAttribute('data-score')),
    );
    for (let i = 1; i < renderedScores.length; i++) {
      expect(renderedScores[i - 1] as number).toBeGreaterThanOrEqual(renderedScores[i] as number);
    }

    // Verify all required columns exist in every row, BOT tags match isBot, and Mute/Report exist online
    let botTagCount = 0;
    for (const rowEl of renderedRows) {
      expect(rowEl.findAllByClass('ft-sb-avatar')).toHaveLength(1);
      expect(rowEl.findAllByClass('ft-sb-name')).toHaveLength(1);
      expect(rowEl.findAllByClass('ft-sb-team')).toHaveLength(1);
      expect(rowEl.findAllByClass('ft-sb-kills')).toHaveLength(1);
      expect(rowEl.findAllByClass('ft-sb-deaths')).toHaveLength(1);
      expect(rowEl.findAllByClass('ft-sb-assists')).toHaveLength(1);
      expect(rowEl.findAllByClass('ft-sb-score')).toHaveLength(1);
      expect(rowEl.findAllByClass('ft-sb-ping')).toHaveLength(1);
      expect(rowEl.findAllByClass('ft-sb-mute')).toHaveLength(1);
      expect(rowEl.findAllByClass('ft-sb-report')).toHaveLength(1);
      botTagCount += rowEl.findAllByClass('ft-sb-bot-tag').length;
    }
    expect(botTagCount).toBe(players16.filter((p) => p.isBot).length);

    // Team totals match exact sum of Old Gold (team 0) and Black (team 1)
    const expectedTeam0 = players16.filter((p) => p.team === 0).reduce((s, p) => s + p.score, 0);
    const expectedTeam1 = players16.filter((p) => p.team === 1).reduce((s, p) => s + p.score, 0);
    expect(sbOnline.teamTotalsEl.hidden).toBe(false);
    expect(sbOnline.teamTotalsEl.getAttribute('data-old-gold-score')).toBe(String(expectedTeam0));
    expect(sbOnline.teamTotalsEl.getAttribute('data-black-score')).toBe(String(expectedTeam1));

    // Clicking Mute & Report invokes moderation handlers
    const topMute = renderedRows[0]?.findAllByClass('ft-sb-mute')[0];
    const topReport = renderedRows[0]?.findAllByClass('ft-sb-report')[0];
    topMute?.click();
    topReport?.click();
    expect(muted).toHaveLength(1);
    expect(reported).toHaveLength(1);

    sbOnline.handleKeyUp({ key: 'Tab' });
    expect(sbOnline.isOpen()).toBe(false);

    // 2. Single-player scoreboard: zero Mute or Report buttons rendered
    const sbOffline = hud.createScoreboardHud(doc, { isOnline: false, isTeamMode: true });
    sbOffline.update({ rows: players16 });
    expect(sbOffline.rowsContainerEl.findAllByClass('ft-sb-mute')).toHaveLength(0);
    expect(sbOffline.rowsContainerEl.findAllByClass('ft-sb-report')).toHaveLength(0);
  });
});

describe('V-UI-030 · Match phase banners and timers', () => {
  it('drives warm-up, match clock, score race, final-30 s alert, respawn countdown, and spawn protection strictly from non-default match rules', () => {
    const doc = createFakeDoc();
    const phaseHud = hud.createMatchPhaseHud(doc);

    const customRules = {
      warmupSeconds: 20,
      matchSeconds: 420,
      respawnSeconds: 5,
      spawnProtectionSeconds: 3,
      scoreLimit: 75,
    };

    // 1. Warm-up phase displays non-default 20 s rule duration
    phaseHud.update(customRules, { phase: 'warmup' });
    expect(phaseHud.warmupBannerEl.hidden).toBe(false);
    expect(phaseHud.warmupBannerEl.textContent).toContain('20s');
    expect(phaseHud.warmupBannerEl.getAttribute('data-rule-warmup-s')).toBe('20');
    expect(phaseHud.playBarEl.hidden).toBe(true);

    // 2. Active play displays score race + rule-driven 7:00 (420 s) clock, with final-30 s alert hidden
    phaseHud.update(customRules, {
      phase: 'live',
      remainingSeconds: 420,
      team0Score: 18,
      team1Score: 14,
    });
    expect(phaseHud.warmupBannerEl.hidden).toBe(true);
    expect(phaseHud.playBarEl.hidden).toBe(false);
    expect(phaseHud.scoreRaceEl.textContent).toBe('18 — 14 · First to 75');
    expect(phaseHud.matchClockEl.textContent).toBe('7:00');
    expect(phaseHud.finalAlertEl.hidden).toBe(true);

    // 3. Final 30 s alert activates when remainingSeconds <= 30
    phaseHud.update(customRules, {
      phase: 'live',
      remainingSeconds: 28,
      team0Score: 69,
      team1Score: 64,
    });
    expect(phaseHud.finalAlertEl.hidden).toBe(false);
    expect(phaseHud.finalAlertEl.textContent).toContain('28 s');

    // 4. Death displays non-default 5 s respawn countdown
    phaseHud.update(customRules, {
      phase: 'live',
      remainingSeconds: 180,
      isDead: true,
    });
    expect(phaseHud.respawnBannerEl.hidden).toBe(false);
    expect(phaseHud.respawnBannerEl.textContent).toContain('5s');
    expect(phaseHud.respawnBannerEl.getAttribute('data-rule-respawn-s')).toBe('5');
    expect(phaseHud.spawnProtectionEl.hidden).toBe(true);

    // 5. Respawned player displays non-default 3 s spawn protection indicator
    phaseHud.update(customRules, {
      phase: 'live',
      remainingSeconds: 175,
      isDead: false,
      spawnProtected: true,
    });
    expect(phaseHud.respawnBannerEl.hidden).toBe(true);
    expect(phaseHud.spawnProtectionEl.hidden).toBe(false);
    expect(phaseHud.spawnProtectionEl.textContent).toContain('3s');
    expect(phaseHud.spawnProtectionEl.getAttribute('data-rule-protection-s')).toBe('3');

    // Missing matchRules throws TypeError rather than falling back to hard-coded durations
    expect(() => phaseHud.update(null)).toThrow(TypeError);
  });
});
