/**
 * The online combat screens' pure helpers: the match clock, the free-for-all order and places,
 * arena names, the objective line, the end board's title and the elimination wording.
 */

import { ElimCause, NO_SLOT } from '@folktown/shared/net';
import { describe, expect, it } from 'vitest';
import {
  arenaLabel,
  causeWord,
  clock,
  eliminationLine,
  MODE_LABEL,
  objectiveText,
  places,
  rankRoster,
  resultTitle,
  TEAM_LABEL,
} from '../../src/net/match-ui.js';

const row = (id, eliminations, timesEliminated, name = `P${id}`) => ({
  id,
  name,
  eliminations,
  timesEliminated,
});

describe('clock', () => {
  it('formats m:ss, rounded up', () => {
    expect(clock(600)).toBe('10:00');
    expect(clock(61)).toBe('1:01');
    expect(clock(59.2)).toBe('1:00');
    expect(clock(0.01)).toBe('0:01');
    expect(clock(0)).toBe('0:00');
    expect(clock(-3)).toBe('0:00');
  });

  it('is empty for an unknown time', () => {
    expect(clock(Number.NaN)).toBe('');
    expect(clock(undefined)).toBe('');
    expect(clock(Number.POSITIVE_INFINITY)).toBe('');
  });
});

describe('rankRoster', () => {
  it('orders by eliminations, then fewer times eliminated, then seat', () => {
    const roster = [row(3, 2, 1), row(0, 5, 4), row(1, 5, 2), row(2, 2, 1)];
    expect(rankRoster(roster).map((r) => r.id)).toEqual([1, 0, 2, 3]);
  });

  it('returns a new array and leaves the roster as it was', () => {
    const roster = [row(1, 0, 0), row(0, 1, 0)];
    const out = rankRoster(roster);
    expect(out).not.toBe(roster);
    expect(out.map((r) => r.id)).toEqual([0, 1]);
    expect(roster.map((r) => r.id)).toEqual([1, 0]);
  });

  it('treats a missing roster as empty', () => {
    expect(rankRoster(undefined)).toEqual([]);
  });
});

describe('places', () => {
  it('shares a place between players level on eliminations and times eliminated', () => {
    expect(places(rankRoster([row(1, 0, 0), row(0, 0, 0)]))).toEqual([1, 1]);
    const ranked = rankRoster([row(0, 3, 1), row(1, 2, 0), row(2, 2, 0), row(3, 1, 5)]);
    expect(places(ranked)).toEqual([1, 2, 2, 4]);
  });

  it('separates players level on eliminations by times eliminated', () => {
    expect(places(rankRoster([row(0, 2, 3), row(1, 2, 1)]))).toEqual([1, 2]);
  });

  it('is empty for an empty list', () => {
    expect(places([])).toEqual([]);
  });
});

describe('arenaLabel', () => {
  it("names arenas from arena.js's list", () => {
    expect(arenaLabel('belltower')).toBe('Bell Tower & WALC');
    expect(arenaLabel('union')).toBe('Union & Stewart');
  });

  it('title-cases an id it does not know', () => {
    expect(arenaLabel('new_arena-two')).toBe('New Arena Two');
    expect(arenaLabel(undefined)).toBe('');
  });
});

describe('objectiveText', () => {
  it('reads the phase and the mode', () => {
    expect(objectiveText({ mode: 'ffa', phase: 'warmup', scoreLimit: 30 })).toBe(
      'Warm-up · Free-for-all',
    );
    expect(objectiveText({ mode: 'tdm', phase: 'live', scoreLimit: 50 })).toBe(
      'Old Gold vs Black · first to 50',
    );
    expect(objectiveText({ mode: 'ffa', phase: 'scoreboard', scoreLimit: 30 })).toBe(
      'Match over · Free-for-all',
    );
  });

  it('shows the room before the first match message', () => {
    expect(objectiveText(null, 'K7Q2')).toBe('Online · K7Q2');
    expect(objectiveText(null)).toBe('Online');
  });
});

describe('resultTitle', () => {
  const roster = [row(0, 3, 1, 'Pete'), row(4, 30, 2, 'Alex')];

  it('names the winner', () => {
    expect(resultTitle({ mode: 'ffa', winner: 4 }, roster, 0)).toBe('Alex wins');
    expect(resultTitle({ mode: 'ffa', winner: 0 }, roster, 0)).toBe('You win');
    expect(resultTitle({ mode: 'tdm', winner: 0 }, roster, 0)).toBe('Old Gold wins');
    expect(resultTitle({ mode: 'tdm', winner: 1 }, roster, 0)).toBe('Black wins');
  });

  it('handles a draw, a winner who has left and no match', () => {
    expect(resultTitle({ mode: 'ffa', winner: null }, roster, 0)).toBe('Draw');
    expect(resultTitle({ mode: 'ffa', winner: 9 }, roster, 0)).toBe('Match over');
    expect(resultTitle(null, roster, 0)).toBe('');
  });
});

describe('causeWord', () => {
  it('words eliminations with no attack behind them', () => {
    expect(causeWord(ElimCause.FALL)).toBe('FELL');
    expect(causeWord(ElimCause.ARENA_EDGE)).toBe('OUT OF BOUNDS');
    expect(causeWord(ElimCause.OTHER)).toBe('OUT OF PLAY');
  });
});

describe('eliminationLine', () => {
  const nameOf = (id) => ['Pete', 'Alex'][id] ?? `#${id}`;
  const weaponOf = (w) => ['M4A1', 'M17'][w] ?? '';
  const ev = (o) => ({ actor: 1, cause: ElimCause.ATTACK, weapon: 0, head: false, ...o });

  it('names who, with what, and a headshot', () => {
    expect(eliminationLine(ev({}), nameOf, weaponOf, 0)).toBe('By Alex · M4A1');
    expect(eliminationLine(ev({ weapon: 1, head: true }), nameOf, weaponOf, 0)).toBe(
      'By Alex · M17 · headshot',
    );
    expect(eliminationLine(ev({ weapon: 7 }), nameOf, weaponOf, 0)).toBe('By Alex');
  });

  it('words falls, the arena edge and eliminations with nobody behind them', () => {
    expect(eliminationLine(ev({ cause: ElimCause.FALL }), nameOf, weaponOf, 0)).toBe('Fell');
    expect(eliminationLine(ev({ cause: ElimCause.ARENA_EDGE }), nameOf, weaponOf, 0)).toBe(
      'Out of bounds',
    );
    expect(eliminationLine(ev({ actor: NO_SLOT }), nameOf, weaponOf, 0)).toBe('Out of play');
    expect(eliminationLine(ev({ actor: 0 }), nameOf, weaponOf, 0)).toBe('Out of play');
    expect(eliminationLine(ev({ cause: ElimCause.OTHER }), nameOf, weaponOf, 0)).toBe(
      'Out of play',
    );
    expect(eliminationLine(null, nameOf, weaponOf, 0)).toBe('');
  });
});

describe('labels', () => {
  it('names the modes and the teams', () => {
    expect(MODE_LABEL).toEqual({ ffa: 'Free-for-all', tdm: 'Old Gold vs Black' });
    expect(TEAM_LABEL).toEqual(['Old Gold', 'Black']);
  });
});
