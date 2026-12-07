/**
 * Data-driven 7-mode registry and 11-arena definitions (`V-MODE-001`, `V-MODE-002`, `V-MODE-003`,
 * `V-MODE-004`, `V-EXP-002`, `V-EXP-005`, `V-EXP-015`).
 *
 * Pure erasable TypeScript with zero Node/DOM/clock/random dependencies so both the browser
 * (single-player worker, HUD, prediction) and the authoritative Node server share one module.
 * `MODES_REGISTRY_DATA` mirrors `data/modes.json` bit for bit, and `parseModesRegistry` loads
 * any JSON string or object override at runtime.
 */

import { createMatchRules, type MatchArena, type MatchRules } from './match.ts';
import { TICK_RATE } from './types.ts';

export const MODE_IDS = ['ffa', 'tdm', 'snd', 'br', 'last-stand', 'free-roam', 'sandbox'] as const;

export type ModeRegistryId = (typeof MODE_IDS)[number];

export const ARENA_IDS = [
  'belltower',
  'union',
  'founders',
  'lawson',
  'honors',
  'krach',
  'stadium',
  'cary',
  'slayter',
  'statue',
  'third-west',
] as const;

export type ArenaId = (typeof ARENA_IDS)[number];

export type ModeWeaponsPolicy =
  | 'loadout'
  | 'loadout_no_heavy'
  | 'loot'
  | 'all'
  | 'all_unlimited'
  | 'none';

export interface ArenaSpawnPoint {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
}

export interface ArenaAmmoBox {
  readonly id: string;
  readonly x: number;
  readonly z: number;
}

export interface ArenaRadii {
  readonly small: 80;
  readonly medium: 110;
  readonly large: 140;
}

export interface ArenaDefinition {
  readonly id: ArenaId;
  readonly label: string;
  readonly folkNames: readonly string[];
  readonly x: number;
  readonly z: number;
  readonly radii: ArenaRadii;
  readonly edgeCountdownSec: number;
  readonly spawns: readonly ArenaSpawnPoint[];
  readonly ammoBoxes: readonly ArenaAmmoBox[];
}

export interface ArenaRadiusTier {
  readonly maxPlayers: number;
  readonly radiusM: 80 | 110 | 140;
}

export interface BattleRoyaleRingPhase {
  readonly waitSec: number;
  readonly shrinkSec: number;
  readonly endRadiusFraction: number;
  readonly dpsOutside: number;
}

export interface ModeDefinition {
  readonly id: ModeRegistryId;
  readonly name: string;
  readonly label: string;
  readonly worldId: string;
  readonly category: 'match' | 'open';
  readonly hasPhases: boolean;
  readonly warmupSec: number;
  readonly scoreboardSec: number;
  readonly timeLimitSec: number;
  readonly scoreLimit: number;
  readonly suicidePenalty: number;
  readonly teams: number;
  readonly teamNames: readonly string[];
  readonly friendlyFireDefault: boolean;
  readonly pvpDefault?: boolean;
  readonly respawn: boolean;
  readonly respawnDelaySec: number;
  readonly spawnProtectionSec: number;
  readonly regen: boolean;
  readonly defaultTimeOfDay?: string;
  readonly weapons: ModeWeaponsPolicy;
  readonly allowWeapons: boolean;
  readonly invulnerableAll?: boolean;
  readonly civilians: boolean;
  readonly civilianTraffic: boolean;
  readonly nonCombatQuests: boolean;
  readonly combatQuests: boolean;
  readonly flyAllowed: boolean;
  readonly godModeAvailable: boolean;
  readonly spawnMenuAvailable: boolean;
  readonly destruction: boolean;
  readonly usesArenas: boolean;
  readonly allowedArenas: readonly ArenaId[];
  readonly maxHumans: number;
  readonly defaultOnlineBots: number;
  readonly maxOnlineBots: number;
  readonly maxSpBots: number;
  readonly titleScreenEntry: boolean;
  readonly safeZoneId?: string;
  readonly roundRules?: {
    readonly roundsToWin: number;
    readonly maxRounds: number;
    readonly swapSidesAfterRound: number;
    readonly freezeSec: number;
    readonly roundDurationSec: number;
    readonly plantHoldSec: number;
    readonly defuseHoldSec: number;
    readonly detonateSec: number;
  };
  readonly battleRoyale?: {
    readonly squadSizes: readonly number[];
    readonly onlineTotalParticipants: number;
    readonly dropAltitudeM: number;
    readonly dropSpeedMps: number;
    readonly autoDropSec: number;
    readonly freefallSpeedMps: number;
    readonly autoParachuteM: number;
    readonly glideForwardMps: number;
    readonly glideDownMps: number;
    readonly bleedOutSec: number;
    readonly reviveHoldSec: number;
    readonly reviveHealth: number;
    readonly ringPhases: readonly BattleRoyaleRingPhase[];
  };
  readonly lastStand?: {
    readonly breatherSec: number;
    readonly waveClearAmmoBonus: number;
    readonly waveClearMaxReserve: number;
    readonly waveClearHealthBonus: number;
    readonly heavyCrateEveryWaves: number;
    readonly reviveHoldSec: number;
    readonly reviveHealth: number;
  };
}

export interface ModesRegistry {
  readonly version: number;
  readonly worldId: string;
  readonly arenaRadiusTiers: readonly ArenaRadiusTier[];
  readonly arenaEdgeCountdownSec: number;
  readonly modes: Readonly<Record<ModeRegistryId, ModeDefinition>>;
  readonly arenas: Readonly<Record<ArenaId, ArenaDefinition>>;
}

export const MODES_REGISTRY_DATA: ModesRegistry = {
  version: 1,
  worldId: 'hifi-campus',
  arenaRadiusTiers: [
    {
      maxPlayers: 6,
      radiusM: 80,
    },
    {
      maxPlayers: 12,
      radiusM: 110,
    },
    {
      maxPlayers: 16,
      radiusM: 140,
    },
  ],
  arenaEdgeCountdownSec: 5,
  modes: {
    ffa: {
      id: 'ffa',
      name: 'Free-for-all',
      label: 'Mall Brawl',
      worldId: 'hifi-campus',
      category: 'match',
      hasPhases: true,
      warmupSec: 15,
      scoreboardSec: 10,
      timeLimitSec: 600,
      scoreLimit: 30,
      suicidePenalty: -1,
      teams: 0,
      teamNames: [],
      friendlyFireDefault: false,
      respawn: true,
      respawnDelaySec: 3,
      spawnProtectionSec: 2,
      regen: true,
      weapons: 'loadout',
      allowWeapons: true,
      civilians: false,
      civilianTraffic: false,
      nonCombatQuests: false,
      combatQuests: false,
      flyAllowed: false,
      godModeAvailable: false,
      spawnMenuAvailable: false,
      destruction: true,
      usesArenas: true,
      allowedArenas: [
        'belltower',
        'union',
        'founders',
        'lawson',
        'honors',
        'krach',
        'stadium',
        'cary',
        'slayter',
        'statue',
        'third-west',
      ],
      maxHumans: 16,
      defaultOnlineBots: 8,
      maxOnlineBots: 16,
      maxSpBots: 31,
      titleScreenEntry: true,
    },
    tdm: {
      id: 'tdm',
      name: 'Team Deathmatch',
      label: 'Gold vs Black',
      worldId: 'hifi-campus',
      category: 'match',
      hasPhases: true,
      warmupSec: 15,
      scoreboardSec: 10,
      timeLimitSec: 600,
      scoreLimit: 50,
      suicidePenalty: 0,
      teams: 2,
      teamNames: ['Old Gold', 'Black'],
      friendlyFireDefault: false,
      respawn: true,
      respawnDelaySec: 3,
      spawnProtectionSec: 2,
      regen: true,
      weapons: 'loadout',
      allowWeapons: true,
      civilians: false,
      civilianTraffic: false,
      nonCombatQuests: false,
      combatQuests: false,
      flyAllowed: false,
      godModeAvailable: false,
      spawnMenuAvailable: false,
      destruction: true,
      usesArenas: true,
      allowedArenas: [
        'belltower',
        'union',
        'founders',
        'lawson',
        'honors',
        'krach',
        'stadium',
        'cary',
        'slayter',
        'statue',
        'third-west',
      ],
      maxHumans: 16,
      defaultOnlineBots: 8,
      maxOnlineBots: 16,
      maxSpBots: 31,
      titleScreenEntry: true,
    },
    snd: {
      id: 'snd',
      name: 'Search & Destroy',
      label: 'Search & Destroy',
      worldId: 'hifi-campus',
      category: 'match',
      hasPhases: true,
      warmupSec: 15,
      scoreboardSec: 10,
      timeLimitSec: 120,
      scoreLimit: 6,
      suicidePenalty: 0,
      teams: 2,
      teamNames: ['Old Gold', 'Black'],
      friendlyFireDefault: false,
      respawn: false,
      respawnDelaySec: 0,
      spawnProtectionSec: 0,
      regen: false,
      defaultTimeOfDay: '16:00',
      weapons: 'loadout_no_heavy',
      allowWeapons: true,
      civilians: false,
      civilianTraffic: false,
      nonCombatQuests: false,
      combatQuests: false,
      flyAllowed: false,
      godModeAvailable: false,
      spawnMenuAvailable: false,
      destruction: true,
      usesArenas: true,
      allowedArenas: ['belltower', 'union', 'lawson', 'founders', 'stadium', 'cary'],
      maxHumans: 16,
      defaultOnlineBots: 8,
      maxOnlineBots: 16,
      maxSpBots: 31,
      titleScreenEntry: true,
      roundRules: {
        roundsToWin: 6,
        maxRounds: 11,
        swapSidesAfterRound: 5,
        freezeSec: 10,
        roundDurationSec: 120,
        plantHoldSec: 5,
        defuseHoldSec: 7,
        detonateSec: 40,
      },
    },
    br: {
      id: 'br',
      name: 'Battle Royale',
      label: 'Campus Royale',
      worldId: 'hifi-campus',
      category: 'match',
      hasPhases: true,
      warmupSec: 15,
      scoreboardSec: 10,
      timeLimitSec: 900,
      scoreLimit: 1,
      suicidePenalty: 0,
      teams: 0,
      teamNames: [],
      friendlyFireDefault: false,
      respawn: false,
      respawnDelaySec: 0,
      spawnProtectionSec: 0,
      regen: false,
      weapons: 'loot',
      allowWeapons: true,
      civilians: false,
      civilianTraffic: false,
      nonCombatQuests: false,
      combatQuests: false,
      flyAllowed: false,
      godModeAvailable: false,
      spawnMenuAvailable: false,
      destruction: true,
      usesArenas: false,
      allowedArenas: [],
      maxHumans: 16,
      defaultOnlineBots: 32,
      maxOnlineBots: 47,
      maxSpBots: 128,
      titleScreenEntry: true,
      battleRoyale: {
        squadSizes: [1, 2, 4],
        onlineTotalParticipants: 48,
        dropAltitudeM: 300,
        dropSpeedMps: 40,
        autoDropSec: 60,
        freefallSpeedMps: 50,
        autoParachuteM: 120,
        glideForwardMps: 12,
        glideDownMps: 5,
        bleedOutSec: 30,
        reviveHoldSec: 5,
        reviveHealth: 30,
        ringPhases: [
          {
            waitSec: 120,
            shrinkSec: 120,
            endRadiusFraction: 0.55,
            dpsOutside: 1,
          },
          {
            waitSec: 90,
            shrinkSec: 90,
            endRadiusFraction: 0.3,
            dpsOutside: 2,
          },
          {
            waitSec: 75,
            shrinkSec: 75,
            endRadiusFraction: 0.16,
            dpsOutside: 4,
          },
          {
            waitSec: 60,
            shrinkSec: 60,
            endRadiusFraction: 0.08,
            dpsOutside: 6,
          },
          {
            waitSec: 45,
            shrinkSec: 45,
            endRadiusFraction: 0.04,
            dpsOutside: 8,
          },
          {
            waitSec: 30,
            shrinkSec: 40,
            endRadiusFraction: 0.015,
            dpsOutside: 10,
          },
          {
            waitSec: 20,
            shrinkSec: 30,
            endRadiusFraction: 0,
            dpsOutside: 15,
          },
        ],
      },
    },
    'last-stand': {
      id: 'last-stand',
      name: 'Last Stand',
      label: 'Last Stand',
      worldId: 'hifi-campus',
      category: 'match',
      hasPhases: true,
      warmupSec: 15,
      scoreboardSec: 10,
      timeLimitSec: 0,
      scoreLimit: 0,
      suicidePenalty: 0,
      teams: 1,
      teamNames: ['Old Gold'],
      friendlyFireDefault: false,
      respawn: false,
      respawnDelaySec: 0,
      spawnProtectionSec: 2,
      regen: true,
      weapons: 'all',
      allowWeapons: true,
      civilians: false,
      civilianTraffic: false,
      nonCombatQuests: false,
      combatQuests: false,
      flyAllowed: false,
      godModeAvailable: false,
      spawnMenuAvailable: false,
      destruction: true,
      usesArenas: true,
      allowedArenas: [
        'belltower',
        'union',
        'founders',
        'lawson',
        'honors',
        'krach',
        'stadium',
        'cary',
        'slayter',
        'statue',
        'third-west',
      ],
      maxHumans: 16,
      defaultOnlineBots: 0,
      maxOnlineBots: 0,
      maxSpBots: 31,
      titleScreenEntry: true,
      lastStand: {
        breatherSec: 9,
        waveClearAmmoBonus: 90,
        waveClearMaxReserve: 240,
        waveClearHealthBonus: 35,
        heavyCrateEveryWaves: 5,
        reviveHoldSec: 5,
        reviveHealth: 30,
      },
    },
    'free-roam': {
      id: 'free-roam',
      name: 'Free Roam',
      label: 'Free Roam',
      worldId: 'hifi-campus',
      category: 'open',
      hasPhases: false,
      warmupSec: 0,
      scoreboardSec: 0,
      timeLimitSec: 0,
      scoreLimit: 0,
      suicidePenalty: 0,
      teams: 0,
      teamNames: [],
      friendlyFireDefault: false,
      respawn: true,
      respawnDelaySec: 0,
      spawnProtectionSec: 0,
      regen: true,
      weapons: 'none',
      allowWeapons: false,
      invulnerableAll: true,
      civilians: true,
      civilianTraffic: true,
      nonCombatQuests: true,
      combatQuests: false,
      flyAllowed: true,
      godModeAvailable: false,
      spawnMenuAvailable: false,
      destruction: false,
      usesArenas: false,
      allowedArenas: [],
      maxHumans: 16,
      defaultOnlineBots: 0,
      maxOnlineBots: 0,
      maxSpBots: 0,
      titleScreenEntry: true,
    },
    sandbox: {
      id: 'sandbox',
      name: 'Sandbox',
      label: 'Sandbox',
      worldId: 'hifi-campus',
      category: 'open',
      hasPhases: false,
      warmupSec: 0,
      scoreboardSec: 0,
      timeLimitSec: 0,
      scoreLimit: 0,
      suicidePenalty: 0,
      teams: 0,
      teamNames: [],
      friendlyFireDefault: false,
      pvpDefault: false,
      respawn: true,
      respawnDelaySec: 2,
      spawnProtectionSec: 2,
      regen: true,
      weapons: 'all_unlimited',
      allowWeapons: true,
      civilians: false,
      civilianTraffic: false,
      nonCombatQuests: false,
      combatQuests: true,
      flyAllowed: true,
      godModeAvailable: true,
      spawnMenuAvailable: true,
      destruction: true,
      usesArenas: false,
      allowedArenas: [],
      maxHumans: 16,
      defaultOnlineBots: 0,
      maxOnlineBots: 128,
      maxSpBots: 128,
      titleScreenEntry: true,
      safeZoneId: 'union-great-hall',
    },
  },
  arenas: {
    belltower: {
      id: 'belltower',
      label: 'Bell Tower & Wilmore Learning Center',
      folkNames: ['Bell Tower', 'Wilmore Learning Center'],
      x: 30,
      z: -40,
      radii: {
        small: 80,
        medium: 110,
        large: 140,
      },
      edgeCountdownSec: 5,
      spawns: [
        {
          x: 10.5,
          z: -17,
          yaw: -0.703,
        },
        {
          x: -2.5,
          z: -53.5,
          yaw: -1.964,
        },
        {
          x: -15.5,
          z: -54,
          yaw: -1.869,
        },
        {
          x: -34.5,
          z: -39,
          yaw: -1.555,
        },
        {
          x: 4.5,
          z: -78.5,
          yaw: -2.557,
        },
        {
          x: -24,
          z: -11.5,
          yaw: -1.085,
        },
        {
          x: -33.5,
          z: -13.5,
          yaw: -1.175,
        },
        {
          x: -14.5,
          z: -11.5,
          yaw: -1.001,
        },
        {
          x: -19.5,
          z: -61,
          yaw: -1.972,
        },
        {
          x: 38,
          z: -88.5,
          yaw: 2.978,
        },
        {
          x: 20,
          z: -103,
          yaw: -2.984,
        },
        {
          x: 44.5,
          z: -65,
          yaw: 2.616,
        },
        {
          x: -26.5,
          z: -59.5,
          yaw: -1.903,
        },
        {
          x: 11,
          z: -2.5,
          yaw: -0.469,
        },
        {
          x: -8,
          z: 12.5,
          yaw: -0.627,
        },
        {
          x: 9,
          z: 16,
          yaw: -0.359,
        },
        {
          x: 41.5,
          z: 27,
          yaw: 0.17,
        },
        {
          x: 32.5,
          z: -113.5,
          yaw: 3.108,
        },
        {
          x: 32,
          z: -105.5,
          yaw: 3.111,
        },
        {
          x: -35,
          z: -30,
          yaw: -1.418,
        },
        {
          x: -20.5,
          z: -69,
          yaw: -2.092,
        },
        {
          x: 22,
          z: -70.5,
          yaw: -2.885,
        },
        {
          x: 41,
          z: -96.5,
          yaw: 2.949,
        },
        {
          x: -12,
          z: -46,
          yaw: -1.713,
        },
        {
          x: 5,
          z: -42,
          yaw: -1.651,
        },
        {
          x: 80,
          z: -57.5,
          yaw: 1.907,
        },
        {
          x: 40.5,
          z: -110.5,
          yaw: 2.994,
        },
        {
          x: 14,
          z: -39.5,
          yaw: -1.54,
        },
        {
          x: 13,
          z: 5.5,
          yaw: -0.358,
        },
        {
          x: 89,
          z: -65.5,
          yaw: 1.979,
        },
        {
          x: 6.5,
          z: -56,
          yaw: -2.169,
        },
        {
          x: 27.5,
          z: 13.5,
          yaw: -0.047,
        },
        {
          x: 16,
          z: -54,
          yaw: -2.356,
        },
        {
          x: 41.5,
          z: -71.5,
          yaw: 2.792,
        },
        {
          x: 9,
          z: 28,
          yaw: -0.3,
        },
        {
          x: 14.5,
          z: -24,
          yaw: -0.77,
        },
        {
          x: -10.5,
          z: -26.5,
          yaw: -1.249,
        },
        {
          x: -3,
          z: 7.5,
          yaw: -0.607,
        },
        {
          x: -22,
          z: 8.5,
          yaw: -0.82,
        },
        {
          x: 70.5,
          z: -65,
          yaw: 2.124,
        },
        {
          x: 40,
          z: -55,
          yaw: 2.554,
        },
        {
          x: 30,
          z: -86.5,
          yaw: -3.14,
        },
        {
          x: 0,
          z: -84.5,
          yaw: -2.548,
        },
        {
          x: -17.5,
          z: 0,
          yaw: -0.871,
        },
      ],
      ammoBoxes: [
        {
          id: 'belltower-ammo-1',
          x: 81.5,
          z: -62.5,
        },
        {
          id: 'belltower-ammo-2',
          x: 35.5,
          z: 10,
        },
        {
          id: 'belltower-ammo-3',
          x: 17,
          z: -28,
        },
        {
          id: 'belltower-ammo-4',
          x: 16,
          z: -40.5,
        },
        {
          id: 'belltower-ammo-5',
          x: 4.5,
          z: -76,
        },
        {
          id: 'belltower-ammo-6',
          x: 47.5,
          z: -69.5,
        },
      ],
    },
    union: {
      id: 'union',
      label: 'Folk Memorial Union & Stuart Center',
      folkNames: ['Folk Memorial Union', 'Stuart Center'],
      x: 180,
      z: 270,
      radii: {
        small: 80,
        medium: 110,
        large: 140,
      },
      edgeCountdownSec: 5,
      spawns: [
        {
          x: 179,
          z: 333.5,
          yaw: -0.016,
        },
        {
          x: 161,
          z: 207,
          yaw: -2.849,
        },
        {
          x: 183,
          z: 340.5,
          yaw: 0.043,
        },
        {
          x: 156.5,
          z: 307,
          yaw: -0.566,
        },
        {
          x: 153.5,
          z: 327,
          yaw: -0.435,
        },
        {
          x: 177.5,
          z: 319,
          yaw: -0.051,
        },
        {
          x: 186.5,
          z: 227.5,
          yaw: 2.99,
        },
        {
          x: 165,
          z: 314,
          yaw: -0.329,
        },
        {
          x: 189,
          z: 262.5,
          yaw: 2.266,
        },
        {
          x: 195,
          z: 335,
          yaw: 0.227,
        },
        {
          x: 194.5,
          z: 208.5,
          yaw: 2.91,
        },
        {
          x: 218.5,
          z: 317.5,
          yaw: 0.681,
        },
        {
          x: 176,
          z: 201,
          yaw: -3.084,
        },
        {
          x: 235,
          z: 318,
          yaw: 0.853,
        },
        {
          x: 223.5,
          z: 306.5,
          yaw: 0.873,
        },
        {
          x: 128.5,
          z: 295,
          yaw: -1.119,
        },
        {
          x: 178,
          z: 235.5,
          yaw: -3.084,
        },
        {
          x: 183,
          z: 201.5,
          yaw: 3.098,
        },
        {
          x: 167.5,
          z: 202,
          yaw: -2.96,
        },
        {
          x: 223.5,
          z: 324,
          yaw: 0.678,
        },
        {
          x: 155,
          z: 316,
          yaw: -0.498,
        },
        {
          x: 133.5,
          z: 219,
          yaw: -2.402,
        },
        {
          x: 152.5,
          z: 208.5,
          yaw: -2.721,
        },
        {
          x: 207,
          z: 312.5,
          yaw: 0.566,
        },
        {
          x: 152,
          z: 337,
          yaw: -0.396,
        },
        {
          x: 191,
          z: 271,
          yaw: 1.48,
        },
        {
          x: 180,
          z: 291,
          yaw: 0,
        },
        {
          x: 194,
          z: 198.5,
          yaw: 2.948,
        },
        {
          x: 243,
          z: 304,
          yaw: 1.076,
        },
        {
          x: 196.5,
          z: 297.5,
          yaw: 0.54,
        },
        {
          x: 174,
          z: 306,
          yaw: -0.165,
        },
        {
          x: 166,
          z: 301,
          yaw: -0.424,
        },
        {
          x: 166.5,
          z: 325.5,
          yaw: -0.239,
        },
        {
          x: 189.5,
          z: 328,
          yaw: 0.162,
        },
        {
          x: 202,
          z: 317.5,
          yaw: 0.43,
        },
        {
          x: 142.5,
          z: 294.5,
          yaw: -0.992,
        },
        {
          x: 181.5,
          z: 211.5,
          yaw: 3.116,
        },
        {
          x: 122.5,
          z: 290,
          yaw: -1.236,
        },
        {
          x: 212.5,
          z: 305,
          yaw: 0.748,
        },
        {
          x: 190,
          z: 238,
          yaw: 2.839,
        },
        {
          x: 194.5,
          z: 221.5,
          yaw: 2.851,
        },
        {
          x: 212.5,
          z: 324,
          yaw: 0.542,
        },
        {
          x: 177.5,
          z: 220.5,
          yaw: -3.091,
        },
        {
          x: 143,
          z: 207,
          yaw: -2.611,
        },
      ],
      ammoBoxes: [
        {
          id: 'union-ammo-1',
          x: 199.5,
          z: 277,
        },
        {
          id: 'union-ammo-2',
          x: 187.5,
          z: 295,
        },
        {
          id: 'union-ammo-3',
          x: 171.5,
          z: 314,
        },
        {
          id: 'union-ammo-4',
          x: 130,
          z: 292,
        },
        {
          id: 'union-ammo-5',
          x: 175,
          z: 236.5,
        },
        {
          id: 'union-ammo-6',
          x: 190,
          z: 233,
        },
      ],
    },
    founders: {
      id: 'founders',
      label: 'Founders Park & Class of 1950 Lecture Hall',
      folkNames: ['Founders Park', 'Class of 1950 Lecture Hall', 'Mathematical Sciences Building'],
      x: -120,
      z: 170,
      radii: {
        small: 80,
        medium: 110,
        large: 140,
      },
      edgeCountdownSec: 5,
      spawns: [
        {
          x: -123,
          z: 158.5,
          yaw: -2.886,
        },
        {
          x: -149,
          z: 166.5,
          yaw: -1.691,
        },
        {
          x: -64.5,
          z: 218.5,
          yaw: 0.853,
        },
        {
          x: -97,
          z: 133,
          yaw: 2.585,
        },
        {
          x: -63,
          z: 185.5,
          yaw: 1.305,
        },
        {
          x: -146,
          z: 194,
          yaw: -0.825,
        },
        {
          x: -126,
          z: 210.5,
          yaw: -0.147,
        },
        {
          x: -124,
          z: 140.5,
          yaw: -3.007,
        },
        {
          x: -111.5,
          z: 137.5,
          yaw: 2.886,
        },
        {
          x: -62.5,
          z: 210,
          yaw: 0.963,
        },
        {
          x: -110.5,
          z: 241,
          yaw: 0.133,
        },
        {
          x: -67,
          z: 175.5,
          yaw: 1.467,
        },
        {
          x: -138.5,
          z: 125,
          yaw: -2.752,
        },
        {
          x: -55.5,
          z: 146,
          yaw: 1.927,
        },
        {
          x: -70,
          z: 194.5,
          yaw: 1.115,
        },
        {
          x: -110.5,
          z: 159.5,
          yaw: 2.406,
        },
        {
          x: -88,
          z: 132,
          yaw: 2.442,
        },
        {
          x: -177.5,
          z: 125.5,
          yaw: -2.229,
        },
        {
          x: -53.5,
          z: 174,
          yaw: 1.511,
        },
        {
          x: -174.5,
          z: 148,
          yaw: -1.954,
        },
        {
          x: -127,
          z: 119.5,
          yaw: -3.004,
        },
        {
          x: -67,
          z: 161,
          yaw: 1.739,
        },
        {
          x: -146.5,
          z: 202,
          yaw: -0.692,
        },
        {
          x: -132,
          z: 161,
          yaw: -2.214,
        },
        {
          x: -78,
          z: 144.5,
          yaw: 2.116,
        },
        {
          x: -156,
          z: 229.5,
          yaw: -0.544,
        },
        {
          x: -53,
          z: 167,
          yaw: 1.616,
        },
        {
          x: -175,
          z: 180.5,
          yaw: -1.382,
        },
        {
          x: -147,
          z: 125,
          yaw: -2.601,
        },
        {
          x: -171,
          z: 158,
          yaw: -1.802,
        },
        {
          x: -134,
          z: 148.5,
          yaw: -2.564,
        },
        {
          x: -96.5,
          z: 118,
          yaw: 2.717,
        },
        {
          x: -48.5,
          z: 158.5,
          yaw: 1.73,
        },
        {
          x: -131.5,
          z: 219.5,
          yaw: -0.228,
        },
        {
          x: -155,
          z: 111.5,
          yaw: -2.602,
        },
        {
          x: -83,
          z: 150.5,
          yaw: 2.056,
        },
        {
          x: -107,
          z: 131,
          yaw: 2.82,
        },
        {
          x: -128,
          z: 106.5,
          yaw: -3.016,
        },
        {
          x: -101.5,
          z: 126,
          yaw: 2.744,
        },
        {
          x: -81,
          z: 173.5,
          yaw: 1.481,
        },
        {
          x: -129.5,
          z: 194,
          yaw: -0.377,
        },
        {
          x: -126,
          z: 98.5,
          yaw: -3.058,
        },
        {
          x: -60.5,
          z: 203,
          yaw: 1.064,
        },
        {
          x: -88.5,
          z: 125,
          yaw: 2.531,
        },
      ],
      ammoBoxes: [
        {
          id: 'founders-ammo-1',
          x: -64.5,
          z: 193.5,
        },
        {
          id: 'founders-ammo-2',
          x: -83.5,
          z: 204,
        },
        {
          id: 'founders-ammo-3',
          x: -122.5,
          z: 188,
        },
        {
          id: 'founders-ammo-4',
          x: -146,
          z: 161.5,
        },
        {
          id: 'founders-ammo-5',
          x: -136,
          z: 120.5,
        },
        {
          id: 'founders-ammo-6',
          x: -99.5,
          z: 131,
        },
      ],
    },
    lawson: {
      id: 'lawson',
      label: 'Lawton Hall & The Armory',
      folkNames: ['Lawton Hall', 'The Armory'],
      x: -210,
      z: -60,
      radii: {
        small: 80,
        medium: 110,
        large: 140,
      },
      edgeCountdownSec: 5,
      spawns: [
        {
          x: -208.5,
          z: -4,
          yaw: 0.027,
        },
        {
          x: -149,
          z: -86,
          yaw: 1.974,
        },
        {
          x: -266.5,
          z: -25,
          yaw: -1.016,
        },
        {
          x: -204,
          z: 7.5,
          yaw: 0.089,
        },
        {
          x: -273,
          z: -74.5,
          yaw: -1.797,
        },
        {
          x: -225.5,
          z: -48.5,
          yaw: -0.932,
        },
        {
          x: -247.5,
          z: -121,
          yaw: -2.59,
        },
        {
          x: -207.5,
          z: -18,
          yaw: 0.059,
        },
        {
          x: -232,
          z: 7.5,
          yaw: -0.315,
        },
        {
          x: -225,
          z: -8,
          yaw: -0.281,
        },
        {
          x: -159,
          z: -70.5,
          yaw: 1.774,
        },
        {
          x: -218.5,
          z: 6.5,
          yaw: -0.127,
        },
        {
          x: -145.5,
          z: -30.5,
          yaw: 1.142,
        },
        {
          x: -154.5,
          z: -40.5,
          yaw: 1.233,
        },
        {
          x: -172,
          z: -22,
          yaw: 0.785,
        },
        {
          x: -242,
          z: -125.5,
          yaw: -2.687,
        },
        {
          x: -153,
          z: -14,
          yaw: 0.892,
        },
        {
          x: -225.5,
          z: -128.5,
          yaw: -2.919,
        },
        {
          x: -243,
          z: -115,
          yaw: -2.601,
        },
        {
          x: -166.5,
          z: -12,
          yaw: 0.736,
        },
        {
          x: -274,
          z: -58,
          yaw: -1.54,
        },
        {
          x: -142,
          z: -68.5,
          yaw: 1.695,
        },
        {
          x: -189,
          z: -13.5,
          yaw: 0.424,
        },
        {
          x: -225.5,
          z: -18.5,
          yaw: -0.357,
        },
        {
          x: -230,
          z: -42,
          yaw: -0.838,
        },
        {
          x: -251.5,
          z: -13,
          yaw: -0.723,
        },
        {
          x: -260.5,
          z: -7,
          yaw: -0.761,
        },
        {
          x: -279.5,
          z: -36,
          yaw: -1.238,
        },
        {
          x: -266.5,
          z: -89,
          yaw: -2.045,
        },
        {
          x: -217.5,
          z: -14.5,
          yaw: -0.163,
        },
        {
          x: -203.5,
          z: -34,
          yaw: 0.245,
        },
        {
          x: -215,
          z: -23.5,
          yaw: -0.136,
        },
        {
          x: -257.5,
          z: -109.5,
          yaw: -2.377,
        },
        {
          x: -215.5,
          z: -107.5,
          yaw: -3.026,
        },
        {
          x: -172,
          z: -7.5,
          yaw: 0.627,
        },
        {
          x: -281.5,
          z: -60,
          yaw: -1.571,
        },
        {
          x: -145.5,
          z: -43,
          yaw: 1.313,
        },
        {
          x: -158.5,
          z: -50.5,
          yaw: 1.388,
        },
        {
          x: -235.5,
          z: -101.5,
          yaw: -2.591,
        },
        {
          x: -265,
          z: -13.5,
          yaw: -0.869,
        },
        {
          x: -229,
          z: -72,
          yaw: -2.134,
        },
        {
          x: -262.5,
          z: -102,
          yaw: -2.246,
        },
        {
          x: -214,
          z: 12,
          yaw: -0.055,
        },
        {
          x: -235,
          z: -3.5,
          yaw: -0.417,
        },
      ],
      ammoBoxes: [
        {
          id: 'lawson-ammo-1',
          x: -144.5,
          z: -51,
        },
        {
          id: 'lawson-ammo-2',
          x: -202.5,
          z: -26.5,
        },
        {
          id: 'lawson-ammo-3',
          x: -215.5,
          z: -31,
        },
        {
          id: 'lawson-ammo-4',
          x: -231.5,
          z: -65.5,
        },
        {
          id: 'lawson-ammo-5',
          x: -219.5,
          z: -81,
        },
        {
          id: 'lawson-ammo-6',
          x: -157,
          z: -96,
        },
      ],
    },
    honors: {
      id: 'honors',
      label: 'Laurel Hall North & Hegel Hall',
      folkNames: ['Laurel Hall North', 'Laurel Hall South', 'Hegel Hall'],
      x: -440,
      z: 40,
      radii: {
        small: 80,
        medium: 110,
        large: 140,
      },
      edgeCountdownSec: 5,
      spawns: [
        {
          x: -482.5,
          z: 5.5,
          yaw: -2.253,
        },
        {
          x: -436,
          z: -25,
          yaw: 3.08,
        },
        {
          x: -432.5,
          z: 6.5,
          yaw: 2.921,
        },
        {
          x: -400,
          z: 65,
          yaw: 1.012,
        },
        {
          x: -466.5,
          z: -7,
          yaw: -2.628,
        },
        {
          x: -413,
          z: 74,
          yaw: 0.671,
        },
        {
          x: -475,
          z: 6,
          yaw: -2.342,
        },
        {
          x: -427,
          z: 67.5,
          yaw: 0.442,
        },
        {
          x: -373,
          z: 19.5,
          yaw: 1.868,
        },
        {
          x: -379,
          z: 43,
          yaw: 1.522,
        },
        {
          x: -399,
          z: 9.5,
          yaw: 2.21,
        },
        {
          x: -440.5,
          z: 95,
          yaw: -0.009,
        },
        {
          x: -459,
          z: 63.5,
          yaw: -0.68,
        },
        {
          x: -436.5,
          z: 107.5,
          yaw: 0.052,
        },
        {
          x: -448,
          z: 90,
          yaw: -0.159,
        },
        {
          x: -395,
          z: 43,
          yaw: 1.504,
        },
        {
          x: -437,
          z: 15,
          yaw: 3.022,
        },
        {
          x: -498,
          z: 56,
          yaw: -1.302,
        },
        {
          x: -436,
          z: 71.5,
          yaw: 0.126,
        },
        {
          x: -430.5,
          z: 83,
          yaw: 0.217,
        },
        {
          x: -381.5,
          z: 6,
          yaw: 2.097,
        },
        {
          x: -395,
          z: 71.5,
          yaw: 0.96,
        },
        {
          x: -464,
          z: 1,
          yaw: -2.59,
        },
        {
          x: -443.5,
          z: -10.5,
          yaw: -3.072,
        },
        {
          x: -392,
          z: 51,
          yaw: 1.346,
        },
        {
          x: -422.5,
          z: -6,
          yaw: 2.778,
        },
        {
          x: -494.5,
          z: 63.5,
          yaw: -1.164,
        },
        {
          x: -373,
          z: 9.5,
          yaw: 1.998,
        },
        {
          x: -445.5,
          z: 57.5,
          yaw: -0.305,
        },
        {
          x: -377,
          z: 56.5,
          yaw: 1.315,
        },
        {
          x: -486,
          z: 95.5,
          yaw: -0.692,
        },
        {
          x: -491.5,
          z: 5,
          yaw: -2.168,
        },
        {
          x: -384,
          z: 79,
          yaw: 0.962,
        },
        {
          x: -370.5,
          z: 38,
          yaw: 1.6,
        },
        {
          x: -423.5,
          z: -20.5,
          yaw: 2.875,
        },
        {
          x: -481.5,
          z: 66.5,
          yaw: -1.003,
        },
        {
          x: -391.5,
          z: 62.5,
          yaw: 1.136,
        },
        {
          x: -412.5,
          z: 52,
          yaw: 1.159,
        },
        {
          x: -452,
          z: 6,
          yaw: -2.802,
        },
        {
          x: -492.5,
          z: 12,
          yaw: -2.061,
        },
        {
          x: -423,
          z: 56,
          yaw: 0.816,
        },
        {
          x: -478,
          z: 47.5,
          yaw: -1.376,
        },
        {
          x: -402,
          z: 45,
          yaw: 1.44,
        },
        {
          x: -387.5,
          z: -6,
          yaw: 2.29,
        },
      ],
      ammoBoxes: [
        {
          id: 'honors-ammo-1',
          x: -414.5,
          z: 40,
        },
        {
          id: 'honors-ammo-2',
          x: -436.5,
          z: 81.5,
        },
        {
          id: 'honors-ammo-3',
          x: -447,
          z: 68,
        },
        {
          id: 'honors-ammo-4',
          x: -482,
          z: 48.5,
        },
        {
          id: 'honors-ammo-5',
          x: -471,
          z: -11,
        },
        {
          id: 'honors-ammo-6',
          x: -425.5,
          z: 9,
        },
      ],
    },
    krach: {
      id: 'krach',
      label: 'Craig Leadership Center & Windham Halls',
      folkNames: ['Craig Leadership Center', 'Windham Halls', 'Cordell Rec Center'],
      x: -630,
      z: -40,
      radii: {
        small: 80,
        medium: 110,
        large: 140,
      },
      edgeCountdownSec: 5,
      spawns: [
        {
          x: -610.5,
          z: -77,
          yaw: 2.657,
        },
        {
          x: -663.5,
          z: -89,
          yaw: -2.542,
        },
        {
          x: -601,
          z: -106.5,
          yaw: 2.73,
        },
        {
          x: -649,
          z: -86.5,
          yaw: -2.754,
        },
        {
          x: -656,
          z: -29,
          yaw: -1.171,
        },
        {
          x: -656.5,
          z: -53.5,
          yaw: -2.042,
        },
        {
          x: -590,
          z: -68,
          yaw: 2.182,
        },
        {
          x: -612.5,
          z: -101,
          yaw: 2.862,
        },
        {
          x: -591.5,
          z: -10,
          yaw: 0.909,
        },
        {
          x: -577.5,
          z: -11.5,
          yaw: 1.073,
        },
        {
          x: -633,
          z: -16.5,
          yaw: -0.127,
        },
        {
          x: -682,
          z: 4,
          yaw: -0.869,
        },
        {
          x: -559,
          z: -25,
          yaw: 1.363,
        },
        {
          x: -647.5,
          z: -12.5,
          yaw: -0.567,
        },
        {
          x: -607.5,
          z: -90.5,
          yaw: 2.722,
        },
        {
          x: -667.5,
          z: -19.5,
          yaw: -1.071,
        },
        {
          x: -624,
          z: -53,
          yaw: 2.709,
        },
        {
          x: -654,
          z: 5.5,
          yaw: -0.485,
        },
        {
          x: -638.5,
          z: -54.5,
          yaw: -2.611,
        },
        {
          x: -569.5,
          z: -44.5,
          yaw: 1.645,
        },
        {
          x: -628,
          z: -82.5,
          yaw: 3.095,
        },
        {
          x: -676,
          z: -22.5,
          yaw: -1.207,
        },
        {
          x: -618.5,
          z: -7.5,
          yaw: 0.34,
        },
        {
          x: -569,
          z: -10,
          yaw: 1.114,
        },
        {
          x: -652,
          z: -62,
          yaw: -2.356,
        },
        {
          x: -601.5,
          z: -94.5,
          yaw: 2.66,
        },
        {
          x: -641.5,
          z: 9.5,
          yaw: -0.228,
        },
        {
          x: -631.5,
          z: 34,
          yaw: -0.02,
        },
        {
          x: -641,
          z: -64.5,
          yaw: -2.72,
        },
        {
          x: -674.5,
          z: 5,
          yaw: -0.78,
        },
        {
          x: -664.5,
          z: -53.5,
          yaw: -1.944,
        },
        {
          x: -659,
          z: -69.5,
          yaw: -2.365,
        },
        {
          x: -571.5,
          z: -69,
          yaw: 2.031,
        },
        {
          x: -601,
          z: 0.5,
          yaw: 0.621,
        },
        {
          x: -632.5,
          z: -90.5,
          yaw: -3.092,
        },
        {
          x: -587,
          z: -96,
          yaw: 2.487,
        },
        {
          x: -671.5,
          z: -9.5,
          yaw: -0.937,
        },
        {
          x: -593.5,
          z: -82,
          yaw: 2.426,
        },
        {
          x: -645.5,
          z: -110.5,
          yaw: -2.925,
        },
        {
          x: -590,
          z: -2,
          yaw: 0.811,
        },
        {
          x: -669,
          z: 21.5,
          yaw: -0.565,
        },
        {
          x: -606,
          z: -10,
          yaw: 0.675,
        },
        {
          x: -663.5,
          z: -101.5,
          yaw: -2.643,
        },
        {
          x: -646.5,
          z: -34.5,
          yaw: -1.249,
        },
      ],
      ammoBoxes: [
        {
          id: 'krach-ammo-1',
          x: -587.5,
          z: -55,
        },
        {
          id: 'krach-ammo-2',
          x: -606.5,
          z: 8.5,
        },
        {
          id: 'krach-ammo-3',
          x: -655,
          z: -15.5,
        },
        {
          id: 'krach-ammo-4',
          x: -655.5,
          z: -49,
        },
        {
          id: 'krach-ammo-5',
          x: -648,
          z: -77.5,
        },
        {
          id: 'krach-ammo-6',
          x: -611,
          z: -68.5,
        },
      ],
    },
    stadium: {
      id: 'stadium',
      label: 'Stadium Mall & Mackie Arena',
      folkNames: ['Stadium Mall', 'Mackie Arena'],
      x: -170,
      z: -520,
      radii: {
        small: 80,
        medium: 110,
        large: 140,
      },
      edgeCountdownSec: 5,
      spawns: [
        {
          x: -222.5,
          z: -523,
          yaw: -1.628,
        },
        {
          x: -176.5,
          z: -473.5,
          yaw: -0.139,
        },
        {
          x: -137.5,
          z: -485.5,
          yaw: 0.756,
        },
        {
          x: -218,
          z: -475,
          yaw: -0.818,
        },
        {
          x: -132.5,
          z: -491.5,
          yaw: 0.921,
        },
        {
          x: -107,
          z: -524,
          yaw: 1.634,
        },
        {
          x: -177,
          z: -466.5,
          yaw: -0.13,
        },
        {
          x: -175.5,
          z: -484.5,
          yaw: -0.154,
        },
        {
          x: -227.5,
          z: -516,
          yaw: -1.501,
        },
        {
          x: -238,
          z: -509,
          yaw: -1.41,
        },
        {
          x: -206,
          z: -496,
          yaw: -0.983,
        },
        {
          x: -215,
          z: -529.5,
          yaw: -1.779,
        },
        {
          x: -237,
          z: -490,
          yaw: -1.15,
        },
        {
          x: -183,
          z: -449.5,
          yaw: -0.182,
        },
        {
          x: -213.5,
          z: -497.5,
          yaw: -1.093,
        },
        {
          x: -228,
          z: -487,
          yaw: -1.054,
        },
        {
          x: -234,
          z: -528,
          yaw: -1.695,
        },
        {
          x: -151,
          z: -482,
          yaw: 0.464,
        },
        {
          x: -218.5,
          z: -560.5,
          yaw: -2.267,
        },
        {
          x: -109.5,
          z: -478.5,
          yaw: 0.97,
        },
        {
          x: -151,
          z: -467,
          yaw: 0.344,
        },
        {
          x: -186.5,
          z: -459.5,
          yaw: -0.266,
        },
        {
          x: -222.5,
          z: -553,
          yaw: -2.132,
        },
        {
          x: -167,
          z: -483.5,
          yaw: 0.082,
        },
        {
          x: -167,
          z: -476.5,
          yaw: 0.069,
        },
        {
          x: -225.5,
          z: -473,
          yaw: -0.868,
        },
        {
          x: -182.5,
          z: -489.5,
          yaw: -0.389,
        },
        {
          x: -213,
          z: -551.5,
          yaw: -2.203,
        },
        {
          x: -208.5,
          z: -476.5,
          yaw: -0.724,
        },
        {
          x: -118.5,
          z: -487,
          yaw: 1.001,
        },
        {
          x: -158,
          z: -478,
          yaw: 0.278,
        },
        {
          x: -227,
          z: -538.5,
          yaw: -1.885,
        },
        {
          x: -213,
          z: -573,
          yaw: -2.46,
        },
        {
          x: -191,
          z: -481.5,
          yaw: -0.499,
        },
        {
          x: -184,
          z: -470,
          yaw: -0.273,
        },
        {
          x: -159.5,
          z: -489,
          yaw: 0.327,
        },
        {
          x: -169.5,
          z: -455,
          yaw: 0.008,
        },
        {
          x: -159,
          z: -468,
          yaw: 0.208,
        },
        {
          x: -109.5,
          z: -513,
          yaw: 1.456,
        },
        {
          x: -118.5,
          z: -496.5,
          yaw: 1.143,
        },
        {
          x: -193.5,
          z: -474,
          yaw: -0.472,
        },
        {
          x: -209,
          z: -512,
          yaw: -1.368,
        },
        {
          x: -194,
          z: -489,
          yaw: -0.659,
        },
        {
          x: -100.5,
          z: -517.5,
          yaw: 1.535,
        },
      ],
      ammoBoxes: [
        {
          id: 'stadium-ammo-1',
          x: -112,
          z: -538,
        },
        {
          id: 'stadium-ammo-2',
          x: -164,
          z: -467.5,
        },
        {
          id: 'stadium-ammo-3',
          x: -191,
          z: -458.5,
        },
        {
          id: 'stadium-ammo-4',
          x: -213,
          z: -535.5,
        },
        {
          id: 'stadium-ammo-5',
          x: -211,
          z: -555.5,
        },
      ],
    },
    cary: {
      id: 'cary',
      label: 'Carry Quad South & Carry Quad East',
      folkNames: ['Carry Quad South', 'Carry Quad East', 'Carry Quad Northeast'],
      x: -330,
      z: -560,
      radii: {
        small: 80,
        medium: 110,
        large: 140,
      },
      edgeCountdownSec: 5,
      spawns: [
        {
          x: -266.5,
          z: -536,
          yaw: 1.209,
        },
        {
          x: -314,
          z: -538,
          yaw: 0.629,
        },
        {
          x: -368.5,
          z: -621.5,
          yaw: -2.582,
        },
        {
          x: -352,
          z: -570,
          yaw: -1.997,
        },
        {
          x: -308,
          z: -623,
          yaw: 2.806,
        },
        {
          x: -281.5,
          z: -520,
          yaw: 0.881,
        },
        {
          x: -289,
          z: -559,
          yaw: 1.546,
        },
        {
          x: -398.5,
          z: -573,
          yaw: -1.758,
        },
        {
          x: -270,
          z: -578.5,
          yaw: 1.87,
        },
        {
          x: -382.5,
          z: -515.5,
          yaw: -0.868,
        },
        {
          x: -283,
          z: -544.5,
          yaw: 1.252,
        },
        {
          x: -322.5,
          z: -496.5,
          yaw: 0.118,
        },
        {
          x: -346,
          z: -505.5,
          yaw: -0.286,
        },
        {
          x: -360,
          z: -616,
          yaw: -2.65,
        },
        {
          x: -260,
          z: -554.5,
          yaw: 1.492,
        },
        {
          x: -319,
          z: -517,
          yaw: 0.25,
        },
        {
          x: -332,
          z: -545.5,
          yaw: -0.137,
        },
        {
          x: -376.5,
          z: -531.5,
          yaw: -1.021,
        },
        {
          x: -389.5,
          z: -517,
          yaw: -0.945,
        },
        {
          x: -317,
          z: -490.5,
          yaw: 0.185,
        },
        {
          x: -394,
          z: -581,
          yaw: -1.888,
        },
        {
          x: -296.5,
          z: -564.5,
          yaw: 1.704,
        },
        {
          x: -347,
          z: -556,
          yaw: -1.34,
        },
        {
          x: -373,
          z: -567,
          yaw: -1.732,
        },
        {
          x: -311.5,
          z: -510,
          yaw: 0.354,
        },
        {
          x: -350,
          z: -588,
          yaw: -2.521,
        },
        {
          x: -271,
          z: -563,
          yaw: 1.622,
        },
        {
          x: -271,
          z: -586,
          yaw: 1.986,
        },
        {
          x: -316.5,
          z: -586,
          yaw: 2.663,
        },
        {
          x: -314.5,
          z: -559.5,
          yaw: 1.539,
        },
        {
          x: -380.5,
          z: -557,
          yaw: -1.511,
        },
        {
          x: -284,
          z: -564.5,
          yaw: 1.668,
        },
        {
          x: -376.5,
          z: -508.5,
          yaw: -0.734,
        },
        {
          x: -391.5,
          z: -541,
          yaw: -1.271,
        },
        {
          x: -329.5,
          z: -578.5,
          yaw: 3.115,
        },
        {
          x: -340.5,
          z: -589.5,
          yaw: -2.8,
        },
        {
          x: -367.5,
          z: -594,
          yaw: -2.307,
        },
        {
          x: -263.5,
          z: -587,
          yaw: 1.956,
        },
        {
          x: -299.5,
          z: -626,
          yaw: 2.709,
        },
        {
          x: -269,
          z: -551.5,
          yaw: 1.432,
        },
        {
          x: -359.5,
          z: -553,
          yaw: -1.338,
        },
        {
          x: -301,
          z: -616,
          yaw: 2.664,
        },
        {
          x: -389,
          z: -589.5,
          yaw: -2.034,
        },
        {
          x: -279,
          z: -550.5,
          yaw: 1.387,
        },
      ],
      ammoBoxes: [
        {
          id: 'cary-ammo-1',
          x: -315.5,
          z: -556,
        },
        {
          id: 'cary-ammo-2',
          x: -328,
          z: -540.5,
        },
        {
          id: 'cary-ammo-3',
          x: -350.5,
          z: -515,
        },
        {
          id: 'cary-ammo-4',
          x: -346.5,
          z: -560,
        },
        {
          id: 'cary-ammo-5',
          x: -347.5,
          z: -582,
        },
        {
          id: 'cary-ammo-6',
          x: -310.5,
          z: -617.5,
        },
      ],
    },
    slayter: {
      id: 'slayter',
      label: 'Slater Hill',
      folkNames: ['Slater Hill', 'Slater Center for Performing Arts'],
      x: -718,
      z: -507,
      radii: {
        small: 80,
        medium: 110,
        large: 140,
      },
      edgeCountdownSec: 5,
      spawns: [
        {
          x: -775.5,
          z: -474,
          yaw: -1.05,
        },
        {
          x: -773,
          z: -536.5,
          yaw: -2.063,
        },
        {
          x: -695,
          z: -527.5,
          yaw: 2.299,
        },
        {
          x: -659,
          z: -493.5,
          yaw: 1.346,
        },
        {
          x: -661,
          z: -463,
          yaw: 0.913,
        },
        {
          x: -695,
          z: -540.5,
          yaw: 2.54,
        },
        {
          x: -771,
          z: -489,
          yaw: -1.243,
        },
        {
          x: -699,
          z: -464,
          yaw: 0.416,
        },
        {
          x: -667.5,
          z: -554.5,
          yaw: 2.326,
        },
        {
          x: -653.5,
          z: -516,
          yaw: 1.709,
        },
        {
          x: -735,
          z: -525.5,
          yaw: -2.398,
        },
        {
          x: -678,
          z: -451,
          yaw: 0.62,
        },
        {
          x: -673.5,
          z: -525.5,
          yaw: 1.965,
        },
        {
          x: -719.5,
          z: -540.5,
          yaw: -3.097,
        },
        {
          x: -761.5,
          z: -557.5,
          yaw: -2.431,
        },
        {
          x: -783,
          z: -519,
          yaw: -1.753,
        },
        {
          x: -674.5,
          z: -490.5,
          yaw: 1.208,
        },
        {
          x: -665.5,
          z: -530.5,
          yaw: 1.992,
        },
        {
          x: -748.5,
          z: -508.5,
          yaw: -1.62,
        },
        {
          x: -719.5,
          z: -566,
          yaw: -3.116,
        },
        {
          x: -791,
          z: -503.5,
          yaw: -1.523,
        },
        {
          x: -717.5,
          z: -433,
          yaw: 0.007,
        },
        {
          x: -742,
          z: -542.5,
          yaw: -2.547,
        },
        {
          x: -769.5,
          z: -478,
          yaw: -1.058,
        },
        {
          x: -771.5,
          z: -461,
          yaw: -0.861,
        },
        {
          x: -766,
          z: -535.5,
          yaw: -2.107,
        },
        {
          x: -741,
          z: -516,
          yaw: -1.944,
        },
        {
          x: -749.5,
          z: -486,
          yaw: -0.983,
        },
        {
          x: -664,
          z: -519,
          yaw: 1.789,
        },
        {
          x: -713.5,
          z: -577,
          yaw: 3.077,
        },
        {
          x: -732.5,
          z: -579,
          yaw: -2.943,
        },
        {
          x: -733.5,
          z: -478,
          yaw: -0.491,
        },
        {
          x: -767,
          z: -503.5,
          yaw: -1.499,
        },
        {
          x: -665,
          z: -498,
          yaw: 1.403,
        },
        {
          x: -662,
          z: -484.5,
          yaw: 1.189,
        },
        {
          x: -711.5,
          z: -472,
          yaw: 0.184,
        },
        {
          x: -749,
          z: -447.5,
          yaw: -0.48,
        },
        {
          x: -713,
          z: -556.5,
          yaw: 3.041,
        },
        {
          x: -724.5,
          z: -471,
          yaw: -0.179,
        },
        {
          x: -679,
          z: -500.5,
          yaw: 1.406,
        },
        {
          x: -706.5,
          z: -547.5,
          yaw: 2.865,
        },
        {
          x: -775.5,
          z: -512.5,
          yaw: -1.666,
        },
        {
          x: -764,
          z: -514.5,
          yaw: -1.732,
        },
        {
          x: -732,
          z: -460.5,
          yaw: -0.292,
        },
      ],
      ammoBoxes: [
        {
          id: 'slayter-ammo-1',
          x: -678,
          z: -505.5,
        },
        {
          id: 'slayter-ammo-2',
          x: -708,
          z: -466,
        },
        {
          id: 'slayter-ammo-3',
          x: -763,
          z: -465.5,
        },
        {
          id: 'slayter-ammo-4',
          x: -779,
          z: -504.5,
        },
        {
          id: 'slayter-ammo-5',
          x: -733.5,
          z: -553,
        },
        {
          id: 'slayter-ammo-6',
          x: -711.5,
          z: -539.5,
        },
      ],
    },
    statue: {
      id: 'statue',
      label: 'Rosswood Stadium & The Riveters',
      folkNames: ['Rosswood Stadium', 'The Riveters'],
      x: -250,
      z: -780,
      radii: {
        small: 80,
        medium: 110,
        large: 140,
      },
      edgeCountdownSec: 5,
      spawns: [
        {
          x: -222,
          z: -826,
          yaw: 2.595,
        },
        {
          x: -300,
          z: -756,
          yaw: -1.123,
        },
        {
          x: -309.5,
          z: -783,
          yaw: -1.621,
        },
        {
          x: -196.5,
          z: -799.5,
          yaw: 1.92,
        },
        {
          x: -282.5,
          z: -718.5,
          yaw: -0.486,
        },
        {
          x: -255,
          z: -706.5,
          yaw: -0.068,
        },
        {
          x: -289,
          z: -734,
          yaw: -0.703,
        },
        {
          x: -278,
          z: -830.5,
          yaw: -2.635,
        },
        {
          x: -241,
          z: -809.5,
          yaw: 2.845,
        },
        {
          x: -282.5,
          z: -842.5,
          yaw: -2.662,
        },
        {
          x: -252,
          z: -830.5,
          yaw: -3.102,
        },
        {
          x: -307,
          z: -753.5,
          yaw: -1.136,
        },
        {
          x: -268.5,
          z: -822,
          yaw: -2.727,
        },
        {
          x: -280,
          z: -737.5,
          yaw: -0.615,
        },
        {
          x: -289.5,
          z: -783,
          yaw: -1.647,
        },
        {
          x: -290,
          z: -769.5,
          yaw: -1.314,
        },
        {
          x: -295,
          z: -811.5,
          yaw: -2.182,
        },
        {
          x: -186,
          z: -804.5,
          yaw: 1.936,
        },
        {
          x: -293,
          z: -833.5,
          yaw: -2.465,
        },
        {
          x: -276.5,
          z: -759.5,
          yaw: -0.912,
        },
        {
          x: -232,
          z: -804.5,
          yaw: 2.508,
        },
        {
          x: -234.5,
          z: -723.5,
          yaw: 0.268,
        },
        {
          x: -270,
          z: -837.5,
          yaw: -2.807,
        },
        {
          x: -220,
          z: -720.5,
          yaw: 0.467,
        },
        {
          x: -282,
          z: -752,
          yaw: -0.852,
        },
        {
          x: -302.5,
          z: -823,
          yaw: -2.257,
        },
        {
          x: -226,
          z: -715,
          yaw: 0.354,
        },
        {
          x: -251.5,
          z: -718.5,
          yaw: -0.024,
        },
        {
          x: -309,
          z: -811.5,
          yaw: -2.061,
        },
        {
          x: -279.5,
          z: -823,
          yaw: -2.54,
        },
        {
          x: -298,
          z: -776.5,
          yaw: -1.498,
        },
        {
          x: -211,
          z: -823,
          yaw: 2.405,
        },
        {
          x: -312.5,
          z: -799,
          yaw: -1.866,
        },
        {
          x: -286.5,
          z: -798,
          yaw: -2.029,
        },
        {
          x: -270.5,
          z: -814,
          yaw: -2.599,
        },
        {
          x: -206.5,
          z: -722.5,
          yaw: 0.648,
        },
        {
          x: -232,
          z: -816.5,
          yaw: 2.683,
        },
        {
          x: -305.5,
          z: -805,
          yaw: -1.994,
        },
        {
          x: -262,
          z: -799.5,
          yaw: -2.59,
        },
        {
          x: -205,
          z: -815.5,
          yaw: 2.239,
        },
        {
          x: -230.5,
          z: -825.5,
          yaw: 2.737,
        },
        {
          x: -299.5,
          z: -731,
          yaw: -0.79,
        },
        {
          x: -257.5,
          z: -813.5,
          yaw: -2.921,
        },
        {
          x: -223.5,
          z: -796.5,
          yaw: 2.128,
        },
      ],
      ammoBoxes: [
        {
          id: 'statue-ammo-1',
          x: -188,
          z: -801,
        },
        {
          id: 'statue-ammo-2',
          x: -237.5,
          z: -720,
        },
        {
          id: 'statue-ammo-3',
          x: -279.5,
          z: -724,
        },
        {
          id: 'statue-ammo-4',
          x: -290,
          z: -789.5,
        },
        {
          id: 'statue-ammo-5',
          x: -297.5,
          z: -815.5,
        },
        {
          id: 'statue-ammo-6',
          x: -212,
          z: -820,
        },
      ],
    },
    'third-west': {
      id: 'third-west',
      label: 'Third and Western Hall',
      folkNames: ['Third and Western Hall', 'Third Avenue Suites'],
      x: -1322,
      z: 47,
      radii: {
        small: 80,
        medium: 110,
        large: 140,
      },
      edgeCountdownSec: 5,
      spawns: [
        {
          x: -1304.5,
          z: -10.5,
          yaw: 2.846,
        },
        {
          x: -1346,
          z: -13,
          yaw: -2.761,
        },
        {
          x: -1274,
          z: 57,
          yaw: 1.365,
        },
        {
          x: -1291.5,
          z: -5,
          yaw: 2.611,
        },
        {
          x: -1314,
          z: -17.5,
          yaw: 3.018,
        },
        {
          x: -1323,
          z: 118.5,
          yaw: -0.014,
        },
        {
          x: -1290.5,
          z: -16.5,
          yaw: 2.681,
        },
        {
          x: -1391.5,
          z: 50,
          yaw: -1.528,
        },
        {
          x: -1341,
          z: -20.5,
          yaw: -2.867,
        },
        {
          x: -1266.5,
          z: 87.5,
          yaw: 0.94,
        },
        {
          x: -1352,
          z: 101.5,
          yaw: -0.503,
        },
        {
          x: -1262.5,
          z: 61,
          yaw: 1.34,
        },
        {
          x: -1339,
          z: -3,
          yaw: -2.814,
        },
        {
          x: -1389.5,
          z: 33.5,
          yaw: -1.768,
        },
        {
          x: -1360.5,
          z: -2.5,
          yaw: -2.481,
        },
        {
          x: -1346.5,
          z: 116.5,
          yaw: -0.339,
        },
        {
          x: -1324,
          z: -4,
          yaw: -3.102,
        },
        {
          x: -1292.5,
          z: 111.5,
          yaw: 0.429,
        },
        {
          x: -1257,
          z: 45.5,
          yaw: 1.594,
        },
        {
          x: -1265,
          z: 6,
          yaw: 2.194,
        },
        {
          x: -1284.5,
          z: -12.5,
          yaw: 2.579,
        },
        {
          x: -1311.5,
          z: -3.5,
          yaw: 2.937,
        },
        {
          x: -1282,
          z: 98,
          yaw: 0.665,
        },
        {
          x: -1295,
          z: 95,
          yaw: 0.512,
        },
        {
          x: -1280.5,
          z: 107.5,
          yaw: 0.601,
        },
        {
          x: -1341.5,
          z: 106.5,
          yaw: -0.317,
        },
        {
          x: -1266,
          z: 32,
          yaw: 1.833,
        },
        {
          x: -1336,
          z: -9.5,
          yaw: -2.899,
        },
        {
          x: -1388.5,
          z: 76,
          yaw: -1.16,
        },
        {
          x: -1386.5,
          z: 42.5,
          yaw: -1.64,
        },
        {
          x: -1256,
          z: 68,
          yaw: 1.263,
        },
        {
          x: -1274,
          z: 66.5,
          yaw: 1.185,
        },
        {
          x: -1321.5,
          z: 97.5,
          yaw: 0.01,
        },
        {
          x: -1299,
          z: -16,
          yaw: 2.792,
        },
        {
          x: -1321,
          z: -13,
          yaw: 3.125,
        },
        {
          x: -1301.5,
          z: 100,
          yaw: 0.369,
        },
        {
          x: -1338.5,
          z: 115,
          yaw: -0.238,
        },
        {
          x: -1260,
          z: 23.5,
          yaw: 1.933,
        },
        {
          x: -1272,
          z: 13.5,
          yaw: 2.161,
        },
        {
          x: -1274.5,
          z: 97.5,
          yaw: 0.755,
        },
        {
          x: -1311,
          z: 106.5,
          yaw: 0.183,
        },
        {
          x: -1333.5,
          z: 120,
          yaw: -0.156,
        },
        {
          x: -1347.5,
          z: -5,
          yaw: -2.686,
        },
        {
          x: -1255.5,
          z: 79,
          yaw: 1.122,
        },
      ],
      ammoBoxes: [
        {
          id: 'third-west-ammo-1',
          x: -1273.5,
          z: 27,
        },
        {
          id: 'third-west-ammo-2',
          x: -1298.5,
          z: 97,
        },
        {
          id: 'third-west-ammo-3',
          x: -1327,
          z: 100.5,
        },
        {
          id: 'third-west-ammo-4',
          x: -1385,
          z: 54,
        },
        {
          id: 'third-west-ammo-5',
          x: -1356.5,
          z: -8.5,
        },
        {
          id: 'third-west-ammo-6',
          x: -1294.5,
          z: -5.5,
        },
      ],
    },
  },
} as const;

export const MODES_LIST: readonly ModeDefinition[] = Object.freeze(
  MODE_IDS.map((id) => MODES_REGISTRY_DATA.modes[id]),
);

export const ARENAS_LIST: readonly ArenaDefinition[] = Object.freeze(
  ARENA_IDS.map((id) => MODES_REGISTRY_DATA.arenas[id]),
);

/** Parses and validates a raw `modes.json` string or object into a `ModesRegistry`. */
export function parseModesRegistry(raw: string | unknown): ModesRegistry {
  const parsed: unknown = typeof raw === 'string' ? JSON.parse(raw) : raw;
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new TypeError('modes registry must be an object');
  }
  const obj = parsed as Record<string, unknown>;
  if (typeof obj.worldId !== 'string' || obj.worldId.length === 0) {
    throw new TypeError('modes registry missing worldId');
  }
  const modesObj = obj.modes as Record<string, unknown> | undefined;
  const arenasObj = obj.arenas as Record<string, unknown> | undefined;
  if (!modesObj || typeof modesObj !== 'object') {
    throw new TypeError('modes registry missing modes map');
  }
  if (!arenasObj || typeof arenasObj !== 'object') {
    throw new TypeError('modes registry missing arenas map');
  }
  for (const id of MODE_IDS) {
    if (!Object.hasOwn(modesObj, id)) {
      throw new TypeError(`modes registry missing required mode "${id}"`);
    }
  }
  for (const id of ARENA_IDS) {
    if (!Object.hasOwn(arenasObj, id)) {
      throw new TypeError(`modes registry missing required arena "${id}"`);
    }
  }
  return parsed as ModesRegistry;
}

/** Returns the `ModeDefinition` for `id`, or `null` when unknown. */
export function getModeDef(
  id: string,
  registry: ModesRegistry = MODES_REGISTRY_DATA,
): ModeDefinition | null {
  if (!Object.hasOwn(registry.modes, id)) return null;
  return registry.modes[id as ModeRegistryId] ?? null;
}

/** Returns the `ArenaDefinition` for `id`, or `null` when unknown. */
export function getArenaDef(
  id: string,
  registry: ModesRegistry = MODES_REGISTRY_DATA,
): ArenaDefinition | null {
  if (!Object.hasOwn(registry.arenas, id)) return null;
  return registry.arenas[id as ArenaId] ?? null;
}

/**
 * Scales arena radius by player count (`V-MODE-004`):
 * `80 m` for `<= 6`, `110 m` for `7..12`, and `140 m` for `13..16+`.
 */
export function arenaRadiusForPlayers(
  playerCount: number,
  registry: ModesRegistry = MODES_REGISTRY_DATA,
): 80 | 110 | 140 {
  const n = Math.max(1, Math.floor(playerCount));
  for (const tier of registry.arenaRadiusTiers) {
    if (n <= tier.maxPlayers) return tier.radiusM;
  }
  return 140;
}

export interface ArenaBoundary {
  readonly id: ArenaId;
  readonly label: string;
  readonly x: number;
  readonly z: number;
  readonly radius: 80 | 110 | 140;
  readonly circumference: number;
  readonly closed: true;
  readonly edgeCountdownSec: number;
}

/** Closed circular arena boundary for `playerCount` (`V-MODE-004`). */
export function arenaBoundaryForPlayers(
  arenaOrId: ArenaDefinition | string,
  playerCount: number,
  registry: ModesRegistry = MODES_REGISTRY_DATA,
): ArenaBoundary {
  const arena = typeof arenaOrId === 'string' ? getArenaDef(arenaOrId, registry) : arenaOrId;
  if (!arena) throw new RangeError(`unknown arena: ${String(arenaOrId)}`);
  const radius = arenaRadiusForPlayers(playerCount, registry);
  return {
    id: arena.id,
    label: arena.label,
    x: arena.x,
    z: arena.z,
    radius,
    circumference: 2 * Math.PI * radius,
    closed: true,
    edgeCountdownSec: arena.edgeCountdownSec,
  };
}

/** Converts arena definitions into `MatchArena` records at the scaled radius for `playerCount`. */
export function toMatchArenas(
  arenaIds: readonly string[] = ARENA_IDS,
  playerCount = 12,
  registry: ModesRegistry = MODES_REGISTRY_DATA,
): MatchArena[] {
  const radius = arenaRadiusForPlayers(playerCount, registry);
  const out: MatchArena[] = [];
  for (const id of arenaIds) {
    const a = getArenaDef(id, registry);
    if (!a) continue;
    out.push({ id: a.id, x: a.x, z: a.z, radius, usable: true });
  }
  return out;
}

/**
 * Builds `MatchRules` from a `ModeDefinition` (or mode id in `registry`), so changing mode data
 * (such as `scoreLimit: 20` in `data/modes.json`) changes live match behaviour with zero code edits
 * (`V-MODE-002`).
 */
export function buildMatchRulesFromMode(
  modeOrId: ModeDefinition | string,
  overrides: Partial<MatchRules> = {},
  registry: ModesRegistry = MODES_REGISTRY_DATA,
): MatchRules {
  const mode = typeof modeOrId === 'string' ? getModeDef(modeOrId, registry) : modeOrId;
  if (!mode) throw new RangeError(`unknown mode: ${String(modeOrId)}`);
  const base = createMatchRules();
  const ffaMode = registry.modes.ffa;
  const tdmMode = registry.modes.tdm;
  return {
    ...base,
    ffaScoreLimit: mode.id === 'ffa' ? mode.scoreLimit : ffaMode.scoreLimit,
    tdmScoreLimit: mode.id === 'tdm' ? mode.scoreLimit : tdmMode.scoreLimit,
    timeLimit: mode.timeLimitSec > 0 ? mode.timeLimitSec : base.timeLimit,
    warmup: mode.warmupSec,
    scoreboard: mode.scoreboardSec,
    respawnDelay: mode.respawn ? mode.respawnDelaySec : base.respawnDelay,
    protection: mode.spawnProtectionSec,
    edgeCountdown: registry.arenaEdgeCountdownSec,
    ...overrides,
  };
}

export interface ArenaBoundaryStep {
  readonly outside: boolean;
  readonly outsideTicks: number;
  readonly remainingSec: number;
  readonly eliminated: boolean;
}

/**
 * Advances one 60 Hz tick of the arena boundary countdown (`V-MODE-004`):
 * stepping outside `radius` increments `outsideTicks` up to `edgeCountdownSec * TICK_RATE` (`300`
 * ticks = `5.0 s`), at which point `eliminated` becomes `true`; returning inside resets it to `0`.
 */
export function stepArenaBoundary(
  distFromCenter: number,
  radius: number,
  outsideTicks: number,
  edgeCountdownSec = 5,
): ArenaBoundaryStep {
  const limitTicks = Math.max(1, Math.round(edgeCountdownSec * TICK_RATE));
  if (distFromCenter <= radius) {
    return {
      outside: false,
      outsideTicks: 0,
      remainingSec: edgeCountdownSec,
      eliminated: false,
    };
  }
  const nextTicks = outsideTicks + 1;
  const eliminated = nextTicks >= limitTicks;
  const ticksLeft = Math.max(0, limitTicks - nextTicks);
  return {
    outside: true,
    outsideTicks: nextTicks,
    remainingSec: ticksLeft / TICK_RATE,
    eliminated,
  };
}
