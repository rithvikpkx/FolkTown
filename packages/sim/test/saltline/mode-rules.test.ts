/**
 * CPU acceptance tests for match phases, room settings, Open-Meteo / competitive weather pinning,
 * TDM auto-balance, FFA, single-player 31-bot Mall Brawl, and 8v8 TDM rules (`V-MODE-003`,
 * `V-MODE-005`, `V-MODE-007`, `V-MODE-008`, `V-MODE-010`, `V-MODE-011`, `V-MODE-012`).
 */

import { describe, expect, it } from 'vitest';
import {
  CAMPUS_ARENA_IDS,
  canSeeTeammateNameplateThroughWalls,
  createMatchPhaseController,
  DAMAGE_CREDIT_WINDOW_S,
  onParticipantDeathAutoBalance,
  rankFfaParticipants,
  resolveJoinPlacement,
  resolveRoomSettings,
  SCOREBOARD_DURATION_S,
  selectTdmRespawnPoint,
  WARMUP_DURATION_S,
} from '../../src/saltline/mode-rules.ts';
import { Rng } from '../../src/saltline/rng.ts';
import { TICK_RATE } from '../../src/saltline/types.ts';

describe('V-MODE-003 & V-MODE-010 · Match phase loop, FFA rules, tie-breakers, and open modes', () => {
  it('transitions bot-only FFA warmup (15 s) -> live -> exact 30th-elimination scoreboard (10 s) -> fresh warmup with scores reset', () => {
    const ctrl = createMatchPhaseController({
      mode: 'ffa',
      arena: 'random',
      botCount: 8,
      seed: 0x2026_0003,
    });

    for (let i = 0; i < 8; i++) {
      ctrl.join(`bot-${i}`, { isBot: true });
    }
    const initialArena = ctrl.state.activeArena;
    expect(ctrl.state.phase).toBe('warmup');
    expect(WARMUP_DURATION_S).toBe(15);
    expect(SCOREBOARD_DURATION_S).toBe(10);

    // Step through 15.0 s (900 ticks) of warmup while bots fire at each other: nothing may score!
    const warmupRng = new Rng(0x1111);
    for (let t = 1; t <= 15 * TICK_RATE; t++) {
      const a = `bot-${warmupRng.int(8)}`;
      const b = `bot-${(warmupRng.int(7) + 1) % 8}`;
      if (a !== b) {
        ctrl.applyHit({ attackerId: a, victimId: b, damage: 60, weaponId: 'm4a1' });
      }
      ctrl.stepTick();
      if (t < 15 * TICK_RATE) {
        expect(ctrl.state.phase).toBe('warmup');
      }
    }

    expect(ctrl.state.phase).toBe('live');
    expect(ctrl.state.phaseTransitions).toHaveLength(1);
    expect(ctrl.state.phaseTransitions[0]?.timeS).toBeCloseTo(15.0, 6);
    expect(ctrl.state.warmupShotsFired).toBeGreaterThan(0);
    for (const p of ctrl.state.participants.values()) {
      expect(p.score).toBe(0);
      expect(p.eliminations).toBe(0);
      expect(p.deaths).toBe(0);
      expect(p.health).toBe(100);
    }

    // Simulate bot-only FFA combat until the exact tick a bot reaches 30 eliminations.
    const combatRng = new Rng(0x4242);
    let exactEndTick = -1;
    while (ctrl.state.phase === 'live') {
      ctrl.stepTick();
      const aliveIds: string[] = [];
      for (const p of ctrl.state.participants.values()) {
        if (p.alive) aliveIds.push(p.id);
      }
      if (aliveIds.length >= 2 && ctrl.state.tick % 4 === 0) {
        const ai = combatRng.int(aliveIds.length);
        let vi = combatRng.int(aliveIds.length - 1);
        if (vi >= ai) vi += 1;
        const attackerId = aliveIds[ai] as string;
        const victimId = aliveIds[vi] as string;
        const hit = ctrl.applyHit({
          attackerId,
          victimId,
          damage: 55,
          weaponId: 'm4a1',
        });
        if (hit.killed && ctrl.state.phase === 'scoreboard') {
          exactEndTick = ctrl.state.tick;
          break;
        }
      }
    }

    expect(ctrl.state.phase).toBe('scoreboard');
    expect(exactEndTick).toBeGreaterThan(15 * TICK_RATE);
    expect(ctrl.state.lastMatchWinner?.endReason).toBe('score-limit');
    expect(ctrl.state.lastMatchWinner?.endTick).toBe(exactEndTick);
    const winnerId = ctrl.state.lastMatchWinner?.winnerPlayerId ?? '';
    expect(ctrl.state.participants.get(winnerId)?.eliminations).toBe(30);

    // Player joining during scoreboard queues for the next warmup (`V-MODE-003`).
    const lateJoin = ctrl.join('human-late', { isBot: false });
    expect(lateJoin.placement).toBe('queued-next-warmup');
    expect(ctrl.state.participants.get('human-late')?.alive).toBe(false);

    // Step 9.98 s (599 ticks): still on scoreboard; 600th tick (10.0 s) rolls over into next warmup!
    ctrl.stepTicks(10 * TICK_RATE - 1);
    expect(ctrl.state.phase).toBe('scoreboard');
    ctrl.stepTick();
    expect(ctrl.state.phase).toBe('warmup');
    expect(ctrl.state.matchIndex).toBe(1);
    // Random arena rotates between matches
    expect(ctrl.state.activeArena).not.toBe(initialArena);
    expect(CAMPUS_ARENA_IDS).toContain(ctrl.state.activeArena);

    // All scores reset to 0 and queued joiner is now active & alive
    for (const p of ctrl.state.participants.values()) {
      expect(p.placement).toBe('active');
      expect(p.alive).toBe(true);
      expect(p.score).toBe(0);
      expect(p.eliminations).toBe(0);
      expect(p.deaths).toBe(0);
    }
  });

  it('ends FFA at exact 600.0 s time limit, scores suicides/falls as -1, breaks ties by fewer deaths, and keeps Free Roam / Sandbox phase-free', () => {
    const ctrl = createMatchPhaseController({ mode: 'ffa', arena: 'belltower', seed: 7 });
    ctrl.join('p1');
    ctrl.join('p2');
    ctrl.stepTicks(15 * TICK_RATE); // -> live at tick 900
    expect(ctrl.state.phase).toBe('live');

    // Suicide / unassisted fall scores -1 (`V-MODE-010`)
    ctrl.applyFallOrSelfDeath('p1', 'fall');
    expect(ctrl.state.participants.get('p1')?.score).toBe(-1);
    expect(ctrl.state.participants.get('p1')?.deaths).toBe(1);

    // Tie-break check (`V-MODE-008`): two players tied at 18 score with 9 vs 11 deaths -> 9 deaths wins!
    const p1 = ctrl.state.participants.get('p1');
    const p2 = ctrl.state.participants.get('p2');
    if (!p1 || !p2) throw new Error('missing participants');
    p1.score = 18;
    p1.eliminations = 18;
    p1.deaths = 9;
    p1.scoreReachedTick = 12_000;
    p2.score = 18;
    p2.eliminations = 18;
    p2.deaths = 11;
    p2.scoreReachedTick = 10_000;

    const ranked = rankFfaParticipants(ctrl.state.participants.values());
    expect(ranked.winnerId).toBe('p1');
    expect(ranked.isDraw).toBe(false);

    // Step exact 600.0 s (36,000 ticks) of live play -> ends on tick 900 + 36,000 = 36,900
    ctrl.stepTicks(600 * TICK_RATE - 1);
    expect(ctrl.state.phase).toBe('live');
    ctrl.stepTick();
    expect(ctrl.state.phase).toBe('scoreboard');
    expect(ctrl.state.lastMatchWinner?.endReason).toBe('time-limit');
    expect(ctrl.state.lastMatchWinner?.winnerPlayerId).toBe('p1');
    expect(ctrl.state.lastMatchWinner?.endTimeS).toBeCloseTo(615.0, 6);

    // Free Roam and Sandbox are open sessions with no match phases (`V-MODE-003`)
    for (const openMode of ['free-roam', 'sandbox'] as const) {
      const openCtrl = createMatchPhaseController({ mode: openMode });
      expect(openCtrl.state.phase).toBe('open');
      openCtrl.stepTicks(5000);
      expect(openCtrl.state.phase).toBe('open');
      expect(openCtrl.state.phaseTransitions).toHaveLength(0);
      expect(openCtrl.getPhaseRemainingSeconds()).toBeNull();
    }
  });
});

describe('V-MODE-005 · Room settings & Open-Meteo / competitive weather pinning', () => {
  it('applies explicit TDM / union / 30 pts / 5 min / 4 Brutal bots / friendlyFire / snow settings, Open-Meteo defaults, and competitive clear-weather pinning', () => {
    // 1. Host-configured TDM room
    const customRoom = resolveRoomSettings({
      mode: 'tdm',
      arena: 'union',
      scoreLimit: 30,
      timeLimitS: 300,
      botCount: 4,
      botDifficulty: 'brutal',
      friendlyFire: true,
      weather: 'snow',
      timeOfDay: 'night',
    });

    expect(customRoom.mode).toBe('tdm');
    expect(customRoom.arenaSelection).toBe('union');
    expect(customRoom.activeArena).toBe('union');
    expect(customRoom.scoreLimit).toBe(30);
    expect(customRoom.timeLimitS).toBe(300);
    expect(customRoom.botCount).toBe(4);
    expect(customRoom.botDifficulty).toBe('brutal');
    expect(customRoom.friendlyFire).toBe(true);
    expect(customRoom.resolvedWeather).toBe('snow');
    expect(customRoom.resolvedTimeOfDay).toBe('night');

    // 2. Default weather ('live') reads mocked West Lafayette Open-Meteo response (snowstorm WMO 75, 19:00)
    const mockedSnowstorm = {
      weatherCode: 75,
      temperatureC: -4,
      windSpeedKmh: 28,
      isDay: 0 as const,
      localHour: 19,
    };
    const liveWeatherRoom = resolveRoomSettings({ mode: 'tdm' }, undefined, mockedSnowstorm);
    expect(liveWeatherRoom.weatherSetting).toBe('live');
    expect(liveWeatherRoom.resolvedWeather).toBe('snow');
    expect(liveWeatherRoom.resolvedTimeOfDay).toBe('dusk');

    // 3. Competitive playlist with clear weather pinned ignores mocked snowstorm AND host snow override
    const competitiveRoom = resolveRoomSettings(
      {
        mode: 'search-and-destroy',
        weather: 'live',
        playlistPinnedClearWeather: true,
      },
      undefined,
      mockedSnowstorm,
    );
    expect(competitiveRoom.playlistPinnedClearWeather).toBe(true);
    expect(competitiveRoom.resolvedWeather).toBe('clear');
  });
});

describe('V-MODE-007 · Mid-match joining & TDM team auto-balance', () => {
  it('places joiners appropriately per mode and balances 6 vs 4 on next death while leaving 5 vs 4 untouched', () => {
    // Mode-specific mid-match join rules
    const sndCtrl = createMatchPhaseController({ mode: 'search-and-destroy' });
    sndCtrl.stepTicks(15 * TICK_RATE); // -> live
    expect(resolveJoinPlacement(sndCtrl.state, 'late-snd').placement).toBe(
      'spectator-until-next-round',
    );

    const brCtrl = createMatchPhaseController({ mode: 'battle-royale' });
    brCtrl.stepTicks(15 * TICK_RATE); // -> live
    expect(resolveJoinPlacement(brCtrl.state, 'late-br').placement).toBe('next-match');

    // TDM 6 vs 4 auto-balance on next death -> 5 vs 5
    const tdmCtrl = createMatchPhaseController({ mode: 'tdm', arena: 'lawson' });
    for (let i = 0; i < 6; i++) {
      tdmCtrl.join(`g-${i}`);
      const p = tdmCtrl.state.participants.get(`g-${i}`);
      if (p) p.team = 'gold';
    }
    for (let i = 0; i < 4; i++) {
      tdmCtrl.join(`b-${i}`);
      const p = tdmCtrl.state.participants.get(`b-${i}`);
      if (p) p.team = 'black';
    }
    tdmCtrl.stepTicks(15 * TICK_RATE); // -> live

    // New joiner before balance would pick smaller team ('black')
    expect(resolveJoinPlacement(tdmCtrl.state, 'probe').team).toBe('black');

    // Kill g-2 on the 6-player Gold team: auto-balances 6 vs 4 -> 5 vs 5!
    const killRes = tdmCtrl.applyHit({
      attackerId: 'b-0',
      victimId: 'g-2',
      damage: 100,
      weaponId: 'm4a1',
    });
    expect(killRes.killed).toBe(true);
    expect(tdmCtrl.state.participants.get('g-2')?.team).toBe('black');

    let goldAfter = 0;
    let blackAfter = 0;
    for (const p of tdmCtrl.state.participants.values()) {
      if (p.team === 'gold') goldAfter++;
      else if (p.team === 'black') blackAfter++;
    }
    expect(goldAfter).toBe(5);
    expect(blackAfter).toBe(5);

    // 5 vs 4: leaving one player so teams are 5 vs 4 leaves teams untouched on death!
    tdmCtrl.leave('g-2'); // now 5 Gold vs 4 Black
    const noMove = onParticipantDeathAutoBalance(tdmCtrl.state, 'g-0');
    expect(noMove.moved).toBe(false);
    expect(noMove.goldCount).toBe(5);
    expect(noMove.blackCount).toBe(4);
    expect(tdmCtrl.state.participants.get('g-0')?.team).toBe('gold');
  });
});

describe('V-MODE-011 · Single-player FFA ("Mall Brawl") 31-bot 10-minute attribution', () => {
  it('runs a 10-minute Mall Brawl with 1 human + 31 bots in a fixed arena and credits every player combat death to a bot whose bullets hit within the preceding 10 s', () => {
    const ctrl = createMatchPhaseController({
      mode: 'ffa',
      arena: 'founders',
      scoreLimit: 9999, // run full 10-minute (600 s) match
      timeLimitS: 600,
      botCount: 31,
      isSinglePlayer: true,
      seed: 0x3a11_b7a1,
    });

    expect(ctrl.state.settings.botCount).toBe(31);
    ctrl.join('human', { isBot: false });
    for (let i = 0; i < 31; i++) {
      ctrl.join(`bot-${i}`, { isBot: true });
    }
    expect(ctrl.state.participants.size).toBe(32);

    // Advance past 15 s warmup into the 10-minute live match
    ctrl.stepTicks(15 * TICK_RATE);
    expect(ctrl.state.phase).toBe('live');

    const rng = new Rng(0x7788_9900);
    const arenasSeenDuringMatch = new Set<string>();

    // Step all 36,000 ticks (10 minutes) of live play
    for (let t = 0; t < 600 * TICK_RATE && ctrl.state.phase === 'live'; t++) {
      arenasSeenDuringMatch.add(ctrl.state.activeArena);

      // Every 15 ticks, bots exchange fire and periodically shoot the human player
      if (t % 15 === 0) {
        const botShooter = `bot-${rng.int(31)}`;
        const human = ctrl.state.participants.get('human');
        if (human?.alive && rng.float() < 0.35) {
          ctrl.applyHit({
            attackerId: botShooter,
            victimId: 'human',
            damage: 34,
            weaponId: 'm4a1',
            isBullet: true,
          });
          // Occasionally the wounded human also stumbles off a ledge within < 10 s of being shot
          if (human.alive && human.health <= 40 && rng.float() < 0.3) {
            ctrl.applyFallOrSelfDeath('human', 'fall');
          }
        } else {
          const otherBot = `bot-${rng.int(31)}`;
          if (otherBot !== botShooter) {
            ctrl.applyHit({
              attackerId: botShooter,
              victimId: otherBot,
              damage: 40,
              weaponId: 'akm',
              isBullet: true,
            });
          }
        }
      }
      ctrl.stepTick();
    }

    // Arena remained strictly fixed for the entire 10-minute match
    expect([...arenasSeenDuringMatch]).toEqual(['founders']);
    expect(ctrl.state.phase).toBe('scoreboard');

    const humanDeaths = ctrl.state.deathLog.filter((d) => d.victimId === 'human');
    expect(humanDeaths.length).toBeGreaterThanOrEqual(15);

    for (const d of humanDeaths) {
      expect(d.killerId).not.toBeNull();
      expect(d.killerId?.startsWith('bot-')).toBe(true);
      expect(d.lastBulletAgeS).not.toBeNull();
      expect(d.lastBulletAgeS as number).toBeGreaterThanOrEqual(0);
      expect(d.lastBulletAgeS as number).toBeLessThanOrEqual(DAMAGE_CREDIT_WINDOW_S);
    }
  });
});

describe('V-MODE-012 · Bot-only 8v8 TDM ("Gold vs Black") rules', () => {
  it('ends at 50 team eliminations or 600 s, deals 0 friendly damage with friendlyFire off, spawns near teammates away from enemies, and limits wall nameplates to 60 m', () => {
    const ctrl = createMatchPhaseController({
      mode: 'tdm',
      arena: 'stadium',
      seed: 0x8008_8008,
    });
    expect(ctrl.state.settings.scoreLimit).toBe(50);
    expect(ctrl.state.settings.timeLimitS).toBe(600);
    expect(ctrl.state.settings.friendlyFire).toBe(false);

    // Join 16 bots (8 Old Gold vs 8 Black)
    for (let i = 0; i < 16; i++) {
      ctrl.join(`tdm-bot-${i}`, { isBot: true });
    }
    ctrl.stepTicks(15 * TICK_RATE);
    expect(ctrl.state.phase).toBe('live');

    const rng = new Rng(0x5050_2026);
    const botIds = Array.from({ length: 16 }, (_, i) => `tdm-bot-${i}`);
    let friendlyDamageDealt = 0;

    while (ctrl.state.phase === 'live') {
      ctrl.stepTick();
      for (let shot = 0; shot < 2; shot++) {
        const attackerId = botIds[rng.int(16)] as string;
        const victimId = botIds[rng.int(16)] as string;
        if (attackerId === victimId) continue;
        const attacker = ctrl.state.participants.get(attackerId);
        const victim = ctrl.state.participants.get(victimId);
        if (!attacker || !victim?.alive) continue;

        const res = ctrl.applyHit({
          attackerId,
          victimId,
          damage: 34,
          weaponId: 'm4a1',
        });
        if (attacker.team === victim.team) {
          friendlyDamageDealt += res.appliedDamage;
          expect(res.blockedFriendlyFire).toBe(true);
        }
        if (ctrl.state.phase !== 'live') break;
      }
    }

    expect(friendlyDamageDealt).toBe(0);
    expect(ctrl.state.friendlyFireBlockedHits).toBeGreaterThan(200);
    expect(ctrl.state.phase).toBe('scoreboard');
    expect(Math.max(ctrl.state.teamScores.gold, ctrl.state.teamScores.black)).toBe(50);
    expect(ctrl.state.lastMatchWinner?.winnerTeam).toBe(
      ctrl.state.teamScores.gold >= 50 ? 'gold' : 'black',
    );

    // Also verify time-limit (600 s) TDM end when score stays below 50
    const timedTdm = createMatchPhaseController({ mode: 'tdm', arena: 'krach' });
    timedTdm.join('g1');
    timedTdm.join('b1');
    timedTdm.stepTicks(15 * TICK_RATE);
    timedTdm.applyHit({ attackerId: 'g1', victimId: 'b1', damage: 100 });
    expect(timedTdm.state.teamScores.gold).toBe(1);
    timedTdm.stepTicks(600 * TICK_RATE);
    expect(timedTdm.state.phase).toBe('scoreboard');
    expect(timedTdm.state.lastMatchWinner?.endReason).toBe('time-limit');
    expect(timedTdm.state.lastMatchWinner?.winnerTeam).toBe('gold');

    // TDM spawn point selection: picks spawn near living teammates and far from living enemies
    const candidateSpawns = [
      { x: -60, y: 0, z: -60 }, // right next to enemies (-58, -58)
      { x: 55, y: 0, z: 55 }, // near teammates (50, 50) and 160 m from enemies
      { x: 0, y: 0, z: 95 }, // far from enemies, but 100 m away from teammates
    ];
    const picked = selectTdmRespawnPoint(
      candidateSpawns,
      [
        { x: 48, y: 0, z: 52 },
        { x: 52, y: 0, z: 49 },
      ],
      [
        { x: -58, y: 0, z: -58 },
        { x: -62, y: 0, z: -55 },
      ],
    );
    expect(picked).toEqual({ x: 55, y: 0, z: 55 });

    // Teammate through-wall nameplate visibility <= 60 m (`V-MODE-012`)
    expect(canSeeTeammateNameplateThroughWalls(0)).toBe(true);
    expect(canSeeTeammateNameplateThroughWalls(59)).toBe(true);
    expect(canSeeTeammateNameplateThroughWalls(60)).toBe(true);
    expect(canSeeTeammateNameplateThroughWalls(61)).toBe(false);
  });
});
