import { describe, expect, it } from 'vitest';
import {
  classifyEntityRelevance,
  createFilteredClientSnapshot,
  filterSnapshotForClient,
  isEventRelevantToObserver,
  RELEVANCE_NEAR_METERS,
  RELEVANCE_NEAR_SQ,
  type RelevanceEntity,
  type RelevanceEvent,
  RelevanceEventKind,
  type RelevanceObserver,
  SERVER_TICK_HZ,
  SNAPSHOT_FULL_HZ,
  TEAMMATE_MINIMAP_HZ,
} from '../src/relevance.ts';

describe('V-NET-033 server entity & event relevance filtering', () => {
  const observer: RelevanceObserver = {
    id: 0,
    team: 0,
    x: 0,
    y: 0,
    z: 0,
  };

  it('exports canonical V-NET-033 distance and rate constants', () => {
    expect(SERVER_TICK_HZ).toBe(60);
    expect(RELEVANCE_NEAR_METERS).toBe(250);
    expect(RELEVANCE_NEAR_SQ).toBe(62_500);
    expect(SNAPSHOT_FULL_HZ).toBe(30);
    expect(TEAMMATE_MINIMAP_HZ).toBe(5);
  });

  it('delivers 50 m entities at 30 Hz, 300 m / 900 m teammates at 5 Hz position-only, and omits far enemies over 10 s', () => {
    const entities: readonly RelevanceEntity[] = [
      // Self (slot 0): always omitted from remote list (covered by own-state block).
      { domain: 'player', id: 0, team: 0, x: 0, y: 0, z: 0 },
      // 50 m entities: full 30 Hz
      {
        domain: 'player',
        id: 1,
        team: 0,
        x: 50,
        y: 0,
        z: 0,
        yaw: 1.2,
        pitch: -0.3,
        crouch: true,
        ads: true,
        weapon: 1,
        attacks: 2,
        reloading: true,
        protection: true,
      },
      {
        domain: 'player',
        id: 2,
        team: 1,
        x: 0,
        y: 0,
        z: 50,
        yaw: -0.8,
        pitch: 0.2,
        ads: true,
        weapon: 1,
        attacks: 1,
      },
      { domain: 'npc', id: 10, team: null, x: -30, y: 0, z: 40, yaw: 0.5 },
      { domain: 'vehicle', id: 20, team: null, x: 30, y: 0, z: -40, yaw: -1.1 },

      // 300 m entities: teammate -> 5 Hz position-only; enemy/NPC/vehicle -> 0 Hz
      {
        domain: 'player',
        id: 3,
        team: 0,
        x: 300,
        y: 2,
        z: 0,
        yaw: 2.1,
        pitch: 0.4,
        crouch: true,
        ads: true,
        weapon: 1,
        attacks: 3,
        reloading: true,
        protection: true,
      },
      { domain: 'player', id: 4, team: 1, x: 0, y: 0, z: 300, yaw: 1.0, attacks: 2 },
      { domain: 'npc', id: 11, team: null, x: -300, y: 0, z: 0 },
      { domain: 'vehicle', id: 21, team: null, x: 0, y: 0, z: -300 },

      // 900 m entities: teammate -> 5 Hz position-only; enemy/NPC -> 0 Hz
      {
        domain: 'player',
        id: 5,
        team: 0,
        x: 900,
        y: 5,
        z: 0,
        yaw: -1.5,
        pitch: -0.5,
        crouch: true,
        ads: true,
        weapon: 1,
        attacks: 1,
        reloading: true,
      },
      { domain: 'player', id: 6, team: 1, x: 0, y: 0, z: 900, yaw: 0.7, attacks: 1 },
      { domain: 'npc', id: 12, team: 1, x: -900, y: 0, z: 0 },
    ];

    const out = createFilteredClientSnapshot();
    const counts = new Map<string, number>();
    let snapshotTicks = 0;

    // 10 seconds at 60 Hz = 600 server ticks (ticks 1..600 -> 300 snapshots on even ticks).
    for (let tick = 1; tick <= 600; tick++) {
      const events: RelevanceEvent[] =
        tick === 240
          ? [
              { kind: RelevanceEventKind.DESTRUCTION, x: 900, y: 4, z: 0, payloadId: 4012 },
              { kind: RelevanceEventKind.WEATHER, x: 900, y: 0, z: 900, payloadId: 3 },
              { kind: RelevanceEventKind.FOOTSTEP, x: 900, y: 0, z: 0, radius: 30 },
            ]
          : [];

      filterSnapshotForClient(tick, observer, entities, events, out);

      if (tick % 2 !== 0) {
        expect(out.isSnapshotTick).toBe(false);
        expect(out.entityCount).toBe(0);
        expect(out.eventCount).toBe(0);
        continue;
      }

      expect(out.isSnapshotTick).toBe(true);
      snapshotTicks++;

      for (let i = 0; i < out.entityCount; i++) {
        const rec = out.entities[i];
        expect(rec).toBeDefined();
        if (!rec) continue;
        const key = `${rec.domain}:${rec.id}`;
        counts.set(key, (counts.get(key) ?? 0) + 1);

        if (rec.id === 1 && rec.domain === 'player') {
          expect(rec.tier).toBe('full');
          expect(rec.positionOnly).toBe(false);
          expect(rec.yaw).toBe(1.2);
          expect(rec.pitch).toBe(-0.3);
          expect(rec.crouch).toBe(true);
          expect(rec.ads).toBe(true);
          expect(rec.weapon).toBe(1);
          expect(rec.attacks).toBe(2);
          expect(rec.reloading).toBe(true);
          expect(rec.protection).toBe(true);
        }

        if ((rec.id === 3 || rec.id === 5) && rec.domain === 'player') {
          expect(rec.tier).toBe('minimap');
          expect(rec.positionOnly).toBe(true);
          expect(rec.yaw).toBe(0);
          expect(rec.pitch).toBe(0);
          expect(rec.crouch).toBe(false);
          expect(rec.ads).toBe(false);
          expect(rec.weapon).toBe(0);
          expect(rec.attacks).toBe(0);
          expect(rec.reloading).toBe(false);
          expect(rec.protection).toBe(false);
        }
      }

      // At tick 240, the 900 m destruction and weather events arrive while the 900 m footstep is culled.
      if (tick === 240) {
        expect(out.eventCount).toBe(2);
        expect(out.events[0]?.kind).toBe(RelevanceEventKind.DESTRUCTION);
        expect(out.events[0]?.payloadId).toBe(4012);
        expect(out.events[1]?.kind).toBe(RelevanceEventKind.WEATHER);
        expect(out.events[1]?.payloadId).toBe(3);
      }
    }

    expect(snapshotTicks).toBe(300);

    // Self omitted
    expect(counts.get('player:0') ?? 0).toBe(0);

    // 50 m entities -> 30 Hz (300 updates in 10 s)
    expect(counts.get('player:1')).toBe(300);
    expect(counts.get('player:2')).toBe(300);
    expect(counts.get('npc:10')).toBe(300);
    expect(counts.get('vehicle:20')).toBe(300);

    // 300 m & 900 m teammates -> 5 Hz (50 updates in 10 s)
    expect(counts.get('player:3')).toBe(50);
    expect(counts.get('player:5')).toBe(50);

    // 300 m & 900 m enemies / neutral NPCs / vehicles -> 0 Hz (0 updates)
    expect(counts.get('player:4') ?? 0).toBe(0);
    expect(counts.get('player:6') ?? 0).toBe(0);
    expect(counts.get('npc:11') ?? 0).toBe(0);
    expect(counts.get('npc:12') ?? 0).toBe(0);
    expect(counts.get('vehicle:21') ?? 0).toBe(0);
  });

  it('promotes far entities to 30 Hz when potentially visible, audible, or rule-revealed, and never leaks in FFA', () => {
    const farEnemy: RelevanceEntity = {
      domain: 'player',
      id: 7,
      team: 1,
      x: 340,
      y: 0,
      z: 0,
    };

    expect(classifyEntityRelevance(observer, farEnemy)).toBe('omitted');

    // Potentially visible (long sightline across Memorial Mall) -> full 30 Hz
    expect(
      classifyEntityRelevance(observer, farEnemy, {
        potentiallyVisible: (_obs, ent) => ent.id === 7,
      }),
    ).toBe('full');

    // Audible gunfire with 400 m reveal radius -> full 30 Hz; 300 m radius at 340 m -> still omitted
    expect(classifyEntityRelevance(observer, { ...farEnemy, audibleRadius: 400 })).toBe('full');
    expect(classifyEntityRelevance(observer, { ...farEnemy, audibleRadius: 300 })).toBe('omitted');

    // Mode rule reveal (bounty / objective carrier) -> full 30 Hz
    expect(classifyEntityRelevance(observer, { ...farEnemy, ruleRevealed: true })).toBe('full');

    // Exact 250 m boundary vs 250.01 m
    expect(
      classifyEntityRelevance(observer, { domain: 'player', id: 8, team: 1, x: 250, y: 0, z: 0 }),
    ).toBe('full');
    expect(
      classifyEntityRelevance(observer, {
        domain: 'player',
        id: 8,
        team: 1,
        x: 250.01,
        y: 0,
        z: 0,
      }),
    ).toBe('omitted');

    // Free-for-all (team = null or -1): never treats another player with null/-1 as a teammate!
    const ffaObserver: RelevanceObserver = { id: 0, team: null, x: 0, y: 0, z: 0 };
    expect(
      classifyEntityRelevance(ffaObserver, {
        domain: 'player',
        id: 9,
        team: null,
        x: 300,
        y: 0,
        z: 0,
      }),
    ).toBe('omitted');
    const negTeamObserver: RelevanceObserver = { id: 0, team: -1, x: 0, y: 0, z: 0 };
    expect(
      classifyEntityRelevance(negTeamObserver, {
        domain: 'player',
        id: 9,
        team: -1,
        x: 300,
        y: 0,
        z: 0,
      }),
    ).toBe('omitted');
  });

  it('delivers personal hit/elimination events at any range and reuses pooled output records without reallocating', () => {
    // Long-range sniper hit at 420 m: attacker (0) and victim (4) both receive it, bystander (2) does not.
    const longShotHit: RelevanceEvent = {
      kind: RelevanceEventKind.HIT,
      x: 420,
      y: 0,
      z: 0,
      radius: 40,
      actorId: 0,
      targetId: 4,
    };
    expect(isEventRelevantToObserver(observer, longShotHit)).toBe(true);
    expect(isEventRelevantToObserver({ id: 4, team: 1, x: 420, y: 0, z: 0 }, longShotHit)).toBe(
      true,
    );
    expect(isEventRelevantToObserver({ id: 2, team: 0, x: -100, y: 0, z: 0 }, longShotHit)).toBe(
      false,
    );

    // Pooled record references stay strictly identical across ticks.
    const out = createFilteredClientSnapshot(8, 8);
    const firstEntRef = out.entities[0];
    const firstEvRef = out.events[0];
    const ent: RelevanceEntity = { domain: 'player', id: 2, team: 1, x: 20, y: 0, z: 0 };
    const ev: RelevanceEvent = { kind: RelevanceEventKind.DESTRUCTION, x: 950, y: 0, z: 0 };

    filterSnapshotForClient(2, observer, [ent], [ev], out);
    filterSnapshotForClient(4, observer, [ent], [ev], out);

    expect(out.entities[0]).toBe(firstEntRef);
    expect(out.events[0]).toBe(firstEvRef);
  });
});
