/**
 * Deterministic match phase state machine, room settings & Open-Meteo / competitive clear-pin
 * weather resolver, mid-match join & TDM auto-balance, and FFA / single-player Mall Brawl / TDM
 * scoring, attribution, friendly-fire & spawn selection rules (`V-MODE-003`, `V-MODE-005`,
 * `V-MODE-007`, `V-MODE-008`, `V-MODE-010`, `V-MODE-011`, `V-MODE-012`).
 *
 * Pure erasable TypeScript in the shared simulation rules core: zero host, DOM, Node, or ambient
 * clock/randomness imports.
 */

import { Rng } from './rng.ts';
import { TICK_DT, TICK_RATE, type Vec3 } from './types.ts';
import { hypot2 } from './vec.ts';

/** Warm-up phase duration in seconds before every match (`V-MODE-003`). */
export const WARMUP_DURATION_S = 15;

/** End-of-match scoreboard duration in seconds before automatic rollover (`V-MODE-003`). */
export const SCOREBOARD_DURATION_S = 10;

/** Combat damage attribution window in seconds (`V-MODE-011`, `V-GAME-023`). */
export const DAMAGE_CREDIT_WINDOW_S = 10;

/** Assist minimum damage threshold within the attribution window (`V-GAME-023`). */
export const ASSIST_DAMAGE_THRESHOLD_HP = 25;

/** Maximum through-wall teammate nameplate visibility distance in TDM (`V-MODE-012`). */
export const TDM_TEAMMATE_WALL_NAMEPLATE_RANGE_M = 60;

/** Canonical 11 campus arena identifiers (`V-MODE-004`). */
export const CAMPUS_ARENA_IDS = Object.freeze([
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
] as const);

export type CampusArenaId = (typeof CAMPUS_ARENA_IDS)[number];

export type GameModeName =
  | 'ffa'
  | 'tdm'
  | 'search-and-destroy'
  | 'battle-royale'
  | 'last-stand'
  | 'sandbox'
  | 'free-roam';

export type MatchModePhase = 'warmup' | 'live' | 'scoreboard' | 'open';

export type BotDifficulty = 'easy' | 'normal' | 'hard' | 'brutal';

export type TeamName = 'gold' | 'black';

export type WeatherCondition =
  | 'clear'
  | 'partly-cloudy'
  | 'overcast'
  | 'fog'
  | 'rain'
  | 'thunderstorm'
  | 'snow';

export type WeatherSetting = 'live' | WeatherCondition;

export type TimeOfDayPreset = 'dawn' | 'morning' | 'noon' | 'afternoon' | 'dusk' | 'night';

export type TimeOfDaySetting = 'live' | TimeOfDayPreset;

export type JoinPlacementKind =
  | 'active'
  | 'queued-next-warmup'
  | 'spectator-until-next-round'
  | 'next-match';

export interface ModeRuleDefaults {
  readonly mode: GameModeName;
  readonly hasMatchPhases: boolean;
  readonly isTeamMode: boolean;
  readonly maxTeamSize: number;
  readonly scoreLimit: number;
  readonly timeLimitS: number;
  readonly respawnDelayS: number;
  readonly regenEnabled: boolean;
  readonly loadoutsEnabled: boolean;
  readonly friendlyFire: boolean;
  readonly maxOnlinePlayers: number;
  readonly defaultBotCount: number;
  readonly maxSinglePlayerBots: number;
  readonly defaultArena: CampusArenaId;
}

export const MODE_RULE_DEFAULTS: Readonly<Record<GameModeName, Readonly<ModeRuleDefaults>>> =
  Object.freeze({
    ffa: Object.freeze({
      mode: 'ffa',
      hasMatchPhases: true,
      isTeamMode: false,
      maxTeamSize: 1,
      scoreLimit: 30,
      timeLimitS: 600,
      respawnDelayS: 3,
      regenEnabled: true,
      loadoutsEnabled: true,
      friendlyFire: false,
      maxOnlinePlayers: 16,
      defaultBotCount: 8,
      maxSinglePlayerBots: 31,
      defaultArena: 'belltower',
    }),
    tdm: Object.freeze({
      mode: 'tdm',
      hasMatchPhases: true,
      isTeamMode: true,
      maxTeamSize: 8,
      scoreLimit: 50,
      timeLimitS: 600,
      respawnDelayS: 3,
      regenEnabled: true,
      loadoutsEnabled: true,
      friendlyFire: false,
      maxOnlinePlayers: 16,
      defaultBotCount: 8,
      maxSinglePlayerBots: 15,
      defaultArena: 'belltower',
    }),
    'search-and-destroy': Object.freeze({
      mode: 'search-and-destroy',
      hasMatchPhases: true,
      isTeamMode: true,
      maxTeamSize: 8,
      scoreLimit: 6,
      timeLimitS: 120,
      respawnDelayS: 0,
      regenEnabled: false,
      loadoutsEnabled: true,
      friendlyFire: false,
      maxOnlinePlayers: 16,
      defaultBotCount: 8,
      maxSinglePlayerBots: 15,
      defaultArena: 'union',
    }),
    'battle-royale': Object.freeze({
      mode: 'battle-royale',
      hasMatchPhases: true,
      isTeamMode: false,
      maxTeamSize: 1,
      scoreLimit: 1,
      timeLimitS: 900,
      respawnDelayS: 0,
      regenEnabled: false,
      loadoutsEnabled: false,
      friendlyFire: false,
      maxOnlinePlayers: 16,
      defaultBotCount: 16,
      maxSinglePlayerBots: 128,
      defaultArena: 'belltower',
    }),
    'last-stand': Object.freeze({
      mode: 'last-stand',
      hasMatchPhases: true,
      isTeamMode: true,
      maxTeamSize: 8,
      scoreLimit: 20,
      timeLimitS: 900,
      respawnDelayS: 5,
      regenEnabled: true,
      loadoutsEnabled: true,
      friendlyFire: false,
      maxOnlinePlayers: 16,
      defaultBotCount: 0,
      maxSinglePlayerBots: 3,
      defaultArena: 'stadium',
    }),
    sandbox: Object.freeze({
      mode: 'sandbox',
      hasMatchPhases: false,
      isTeamMode: false,
      maxTeamSize: 1,
      scoreLimit: 0,
      timeLimitS: 0,
      respawnDelayS: 2,
      regenEnabled: true,
      loadoutsEnabled: true,
      friendlyFire: true,
      maxOnlinePlayers: 16,
      defaultBotCount: 0,
      maxSinglePlayerBots: 128,
      defaultArena: 'belltower',
    }),
    'free-roam': Object.freeze({
      mode: 'free-roam',
      hasMatchPhases: false,
      isTeamMode: false,
      maxTeamSize: 1,
      scoreLimit: 0,
      timeLimitS: 0,
      respawnDelayS: 2,
      regenEnabled: true,
      loadoutsEnabled: false,
      friendlyFire: false,
      maxOnlinePlayers: 16,
      defaultBotCount: 0,
      maxSinglePlayerBots: 0,
      defaultArena: 'belltower',
    }),
  });

// ---------------------------------------------------------------------------
// Room settings & Open-Meteo / competitive weather resolver (V-MODE-005)
// ---------------------------------------------------------------------------

/** Snapshot from West Lafayette Open-Meteo live weather provider (`V-MODE-005`). */
export interface WeatherProviderSnapshot {
  readonly weatherCode: number;
  readonly temperatureC?: number;
  readonly windSpeedKmh?: number;
  readonly isDay?: 0 | 1 | boolean;
  readonly localHour?: number;
}

export interface RoomSettingsInput {
  readonly mode?: GameModeName;
  readonly arena?: CampusArenaId | 'random';
  readonly scoreLimit?: number;
  readonly timeLimitS?: number;
  readonly botCount?: number;
  readonly botDifficulty?: BotDifficulty;
  readonly friendlyFire?: boolean;
  readonly weather?: WeatherSetting;
  readonly timeOfDay?: TimeOfDaySetting;
  readonly playlistPinnedClearWeather?: boolean;
  readonly isSinglePlayer?: boolean;
  readonly seed?: number;
}

export interface ResolvedRoomSettings {
  readonly mode: GameModeName;
  readonly hasMatchPhases: boolean;
  readonly isTeamMode: boolean;
  readonly maxTeamSize: number;
  readonly arenaSelection: CampusArenaId | 'random';
  readonly activeArena: CampusArenaId;
  readonly scoreLimit: number;
  readonly timeLimitS: number;
  readonly respawnDelayS: number;
  readonly regenEnabled: boolean;
  readonly loadoutsEnabled: boolean;
  readonly botCount: number;
  readonly botDifficulty: BotDifficulty;
  readonly friendlyFire: boolean;
  readonly weatherSetting: WeatherSetting;
  readonly resolvedWeather: WeatherCondition;
  readonly timeOfDaySetting: TimeOfDaySetting;
  readonly resolvedTimeOfDay: TimeOfDayPreset;
  readonly playlistPinnedClearWeather: boolean;
  readonly isSinglePlayer: boolean;
  readonly seed: number;
}

/** Maps a WMO Open-Meteo weather code to a canonical FolkTown `WeatherCondition` (`V-MODE-005`). */
export function mapOpenMeteoWeatherCode(code: number): WeatherCondition {
  if (code === 0) return 'clear';
  if (code === 1 || code === 2) return 'partly-cloudy';
  if (code === 3) return 'overcast';
  if (code === 45 || code === 48) return 'fog';
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if (code >= 95 && code <= 99) return 'thunderstorm';
  return 'overcast';
}

/** Maps a local 24-hour clock value to a `TimeOfDayPreset` (`V-MODE-005`). */
export function mapHourToTimeOfDay(localHour: number, isDay?: 0 | 1 | boolean): TimeOfDayPreset {
  const h = ((Math.floor(localHour) % 24) + 24) % 24;
  if (h >= 5 && h <= 6) return 'dawn';
  if (h >= 7 && h <= 10) return 'morning';
  if (h >= 11 && h <= 13) return 'noon';
  if (h >= 14 && h <= 17) return 'afternoon';
  if (h >= 18 && h <= 20) return 'dusk';
  if (isDay === true || isDay === 1) return 'afternoon';
  return 'night';
}

function pickRandomArena(rng: Rng, exclude?: CampusArenaId): CampusArenaId {
  if (exclude === undefined) {
    return CAMPUS_ARENA_IDS[rng.int(CAMPUS_ARENA_IDS.length)] as CampusArenaId;
  }
  const pool = CAMPUS_ARENA_IDS.filter((a) => a !== exclude);
  return pool[rng.int(pool.length)] as CampusArenaId;
}

/**
 * Resolves room settings from host/menu overrides, mode defaults, and an optional Open-Meteo
 * snapshot (`V-MODE-005`). Competitive clear-weather pinning overrides both live and host weather.
 */
export function resolveRoomSettings(
  input: RoomSettingsInput = {},
  modeDefaults?: Partial<ModeRuleDefaults>,
  weatherProviderSnapshot?: WeatherProviderSnapshot | null,
): ResolvedRoomSettings {
  const mode: GameModeName = input.mode ?? modeDefaults?.mode ?? 'ffa';
  const base: ModeRuleDefaults = {
    ...MODE_RULE_DEFAULTS[mode],
    ...modeDefaults,
    mode,
  };

  const seed = (input.seed ?? 0x5a17_2026) >>> 0;
  const rng = new Rng(seed);
  const arenaSelection: CampusArenaId | 'random' = input.arena ?? base.defaultArena;
  const activeArena: CampusArenaId =
    arenaSelection === 'random' ? pickRandomArena(rng) : arenaSelection;

  const isSinglePlayer = Boolean(input.isSinglePlayer);
  const maxBots =
    mode === 'free-roam' ? 0 : isSinglePlayer ? base.maxSinglePlayerBots : base.maxOnlinePlayers;
  const rawBotCount = input.botCount ?? base.defaultBotCount;
  const botCount = Math.min(maxBots, Math.max(0, Math.floor(rawBotCount)));

  const botDifficulty: BotDifficulty = input.botDifficulty ?? 'normal';
  const scoreLimit =
    input.scoreLimit !== undefined ? Math.max(0, Math.floor(input.scoreLimit)) : base.scoreLimit;
  const timeLimitS =
    input.timeLimitS !== undefined ? Math.max(0, input.timeLimitS) : base.timeLimitS;
  const friendlyFire =
    input.friendlyFire !== undefined ? Boolean(input.friendlyFire) : base.friendlyFire;

  const playlistPinnedClearWeather = Boolean(input.playlistPinnedClearWeather);
  const weatherSetting: WeatherSetting = input.weather ?? 'live';

  let resolvedWeather: WeatherCondition;
  if (playlistPinnedClearWeather) {
    resolvedWeather = 'clear';
  } else if (weatherSetting !== 'live') {
    resolvedWeather = weatherSetting;
  } else if (weatherProviderSnapshot) {
    resolvedWeather = mapOpenMeteoWeatherCode(weatherProviderSnapshot.weatherCode);
  } else {
    resolvedWeather = 'clear';
  }

  const timeOfDaySetting: TimeOfDaySetting = input.timeOfDay ?? 'live';
  let resolvedTimeOfDay: TimeOfDayPreset;
  if (timeOfDaySetting !== 'live') {
    resolvedTimeOfDay = timeOfDaySetting;
  } else if (weatherProviderSnapshot && typeof weatherProviderSnapshot.localHour === 'number') {
    resolvedTimeOfDay = mapHourToTimeOfDay(
      weatherProviderSnapshot.localHour,
      weatherProviderSnapshot.isDay,
    );
  } else if (weatherProviderSnapshot && weatherProviderSnapshot.isDay !== undefined) {
    resolvedTimeOfDay =
      weatherProviderSnapshot.isDay === true || weatherProviderSnapshot.isDay === 1
        ? 'noon'
        : 'night';
  } else {
    resolvedTimeOfDay = 'noon';
  }

  return Object.freeze({
    mode,
    hasMatchPhases: base.hasMatchPhases,
    isTeamMode: base.isTeamMode,
    maxTeamSize: base.maxTeamSize,
    arenaSelection,
    activeArena,
    scoreLimit,
    timeLimitS,
    respawnDelayS: base.respawnDelayS,
    regenEnabled: base.regenEnabled,
    loadoutsEnabled: base.loadoutsEnabled,
    botCount,
    botDifficulty,
    friendlyFire,
    weatherSetting,
    resolvedWeather,
    timeOfDaySetting,
    resolvedTimeOfDay,
    playlistPinnedClearWeather,
    isSinglePlayer,
    seed,
  });
}

// ---------------------------------------------------------------------------
// Match participants, join placement, auto-balance & tie-breaking
// ---------------------------------------------------------------------------

export interface DamageRecord {
  readonly attackerId: string;
  readonly weaponId: string;
  readonly damage: number;
  readonly tick: number;
  readonly isBullet: boolean;
}

export interface ParticipantState {
  readonly id: string;
  name: string;
  isBot: boolean;
  team: TeamName | null;
  placement: JoinPlacementKind;
  alive: boolean;
  health: number;
  maxHealth: number;
  respawnAtTick: number;
  score: number;
  eliminations: number;
  deaths: number;
  assists: number;
  scoreReachedTick: number;
  damageLog: DamageRecord[];
}

export interface PhaseTransitionRecord {
  readonly tick: number;
  readonly timeS: number;
  readonly from: MatchModePhase;
  readonly to: MatchModePhase;
  readonly matchIndex: number;
  readonly activeArena: CampusArenaId;
}

export interface RecordedDeathEvent {
  readonly tick: number;
  readonly timeS: number;
  readonly matchIndex: number;
  readonly victimId: string;
  readonly killerId: string | null;
  readonly assistantIds: readonly string[];
  readonly cause: 'weapon' | 'fall' | 'suicide' | 'world';
  readonly lastBulletAgeS: number | null;
}

export interface MatchWinnerSummary {
  readonly mode: GameModeName;
  readonly isDraw: boolean;
  readonly winnerPlayerId: string | null;
  readonly winnerTeam: TeamName | null;
  readonly endReason: 'score-limit' | 'time-limit';
  readonly endTick: number;
  readonly endTimeS: number;
}

export interface MatchRulesState {
  settings: ResolvedRoomSettings;
  rng: Rng;
  tick: number;
  matchIndex: number;
  phase: MatchModePhase;
  phaseStartTick: number;
  activeArena: CampusArenaId;
  participants: Map<string, ParticipantState>;
  teamScores: { gold: number; black: number };
  teamScoreReachedTick: { gold: number; black: number };
  friendlyFireBlockedHits: number;
  warmupShotsFired: number;
  phaseTransitions: PhaseTransitionRecord[];
  deathLog: RecordedDeathEvent[];
  lastMatchWinner: MatchWinnerSummary | null;
}

export interface JoinPlacementResult {
  readonly playerId: string;
  readonly placement: JoinPlacementKind;
  readonly team: TeamName | null;
}

export interface AutoBalanceResult {
  readonly moved: boolean;
  readonly playerId: string | null;
  readonly fromTeam: TeamName | null;
  readonly toTeam: TeamName | null;
  readonly goldCount: number;
  readonly blackCount: number;
}

function countTeams(participants: ReadonlyMap<string, ParticipantState>): {
  goldCount: number;
  blackCount: number;
} {
  let goldCount = 0;
  let blackCount = 0;
  for (const p of participants.values()) {
    if (p.team === 'gold') goldCount++;
    else if (p.team === 'black') blackCount++;
  }
  return { goldCount, blackCount };
}

/**
 * Determines how a newly joining participant enters an active room and which team they receive
 * (`V-MODE-003`, `V-MODE-007`).
 */
export function resolveJoinPlacement(
  state: Pick<MatchRulesState, 'settings' | 'phase' | 'participants'>,
  playerId: string,
  preferredTeam?: TeamName,
): JoinPlacementResult {
  let team: TeamName | null = null;
  if (state.settings.isTeamMode) {
    const { goldCount, blackCount } = countTeams(state.participants);
    if (goldCount < blackCount) team = 'gold';
    else if (blackCount < goldCount) team = 'black';
    else team = preferredTeam ?? 'gold';
  }

  if (state.phase === 'scoreboard') {
    return { playerId, placement: 'queued-next-warmup', team };
  }

  const mode = state.settings.mode;
  if (mode === 'search-and-destroy') {
    return {
      playerId,
      placement: state.phase === 'warmup' ? 'active' : 'spectator-until-next-round',
      team,
    };
  }
  if (mode === 'battle-royale') {
    return {
      playerId,
      placement: state.phase === 'warmup' ? 'active' : 'next-match',
      team,
    };
  }
  return { playerId, placement: 'active', team };
}

/**
 * Evaluates TDM / team-mode auto-balance on participant death or round boundary (`V-MODE-007`):
 * when team sizes differ by `>= 2` (`6 vs 4`), moves one participant from the larger team to the
 * smaller team (`-> 5 vs 5`); leaves teams differing by `<= 1` (`5 vs 4`) untouched.
 */
export function onParticipantDeathAutoBalance(
  state: Pick<MatchRulesState, 'settings' | 'participants'>,
  deadPlayerId?: string,
): AutoBalanceResult {
  const before = countTeams(state.participants);
  if (!state.settings.isTeamMode || Math.abs(before.goldCount - before.blackCount) < 2) {
    return {
      moved: false,
      playerId: null,
      fromTeam: null,
      toTeam: null,
      goldCount: before.goldCount,
      blackCount: before.blackCount,
    };
  }

  const largerTeam: TeamName = before.goldCount > before.blackCount ? 'gold' : 'black';
  const smallerTeam: TeamName = largerTeam === 'gold' ? 'black' : 'gold';

  let candidate: ParticipantState | undefined;
  if (deadPlayerId !== undefined) {
    const dead = state.participants.get(deadPlayerId);
    if (dead && dead.team === largerTeam) {
      candidate = dead;
    }
  }
  if (!candidate) {
    // Fallback for between-round balance: pick a dead or most-recently-added player on largerTeam.
    for (const p of state.participants.values()) {
      if (p.team === largerTeam && (!candidate || !p.alive)) {
        candidate = p;
      }
    }
  }

  if (!candidate) {
    return {
      moved: false,
      playerId: null,
      fromTeam: null,
      toTeam: null,
      goldCount: before.goldCount,
      blackCount: before.blackCount,
    };
  }

  candidate.team = smallerTeam;
  const after = countTeams(state.participants);
  return {
    moved: true,
    playerId: candidate.id,
    fromTeam: largerTeam,
    toTeam: smallerTeam,
    goldCount: after.goldCount,
    blackCount: after.blackCount,
  };
}

/**
 * Ranks FFA participants and resolves tie-breaking (`V-MODE-008`, `V-MODE-010`):
 * 1. Higher `score`
 * 2. Fewer `deaths`
 * 3. Earlier `scoreReachedTick`
 * Else exact draw.
 */
export function rankFfaParticipants(participants: Iterable<ParticipantState>): {
  standings: ParticipantState[];
  winnerId: string | null;
  isDraw: boolean;
} {
  const active = [...participants].filter((p) => p.placement === 'active');
  active.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.deaths !== b.deaths) return a.deaths - b.deaths;
    if (a.scoreReachedTick !== b.scoreReachedTick) return a.scoreReachedTick - b.scoreReachedTick;
    return a.id.localeCompare(b.id);
  });

  if (active.length === 0) {
    return { standings: active, winnerId: null, isDraw: true };
  }
  if (active.length === 1) {
    return { standings: active, winnerId: (active[0] as ParticipantState).id, isDraw: false };
  }
  const first = active[0] as ParticipantState;
  const second = active[1] as ParticipantState;
  const exactTie =
    first.score === second.score &&
    first.deaths === second.deaths &&
    first.scoreReachedTick === second.scoreReachedTick;
  return {
    standings: active,
    winnerId: exactTie ? null : first.id,
    isDraw: exactTie,
  };
}

/** True when a TDM teammate nameplate is visible through walls at `distanceM` (`<= 60 m`, `V-MODE-012`). */
export function canSeeTeammateNameplateThroughWalls(distanceM: number): boolean {
  return (
    Number.isFinite(distanceM) && distanceM >= 0 && distanceM <= TDM_TEAMMATE_WALL_NAMEPLATE_RANGE_M
  );
}

/**
 * Selects a TDM respawn point near living teammates and away from living enemies (`V-MODE-012`).
 */
export function selectTdmRespawnPoint(
  spawns: readonly Vec3[],
  livingTeammates: readonly Vec3[],
  livingEnemies: readonly Vec3[],
): Vec3 {
  if (spawns.length === 0) {
    throw new RangeError('selectTdmRespawnPoint requires at least one candidate spawn point');
  }

  let bestSpawn = spawns[0] as Vec3;
  let bestScore = Number.NEGATIVE_INFINITY;

  for (let i = 0; i < spawns.length; i++) {
    const sp = spawns[i] as Vec3;

    let minEnemyDist = Number.POSITIVE_INFINITY;
    for (let e = 0; e < livingEnemies.length; e++) {
      const en = livingEnemies[e] as Vec3;
      const d = hypot2(sp.x - en.x, sp.z - en.z);
      if (d < minEnemyDist) minEnemyDist = d;
    }

    let nearestMateDist = 0;
    if (livingTeammates.length > 0) {
      nearestMateDist = Number.POSITIVE_INFINITY;
      for (let m = 0; m < livingTeammates.length; m++) {
        const tm = livingTeammates[m] as Vec3;
        const d = hypot2(sp.x - tm.x, sp.z - tm.z);
        if (d < nearestMateDist) nearestMateDist = d;
      }
    }

    // Strongly penalize spawning right on top of an enemy (< 20 m), reward enemy separation up to
    // 90 m, and prefer proximity to living teammates.
    const dangerPenalty = minEnemyDist < 20 ? (20 - minEnemyDist) * 8 : 0;
    const enemySeparationScore = livingEnemies.length > 0 ? Math.min(minEnemyDist, 90) * 1.4 : 0;
    const teammateProximityScore = livingTeammates.length > 0 ? -nearestMateDist * 0.85 : 0;
    const candidateScore = enemySeparationScore + teammateProximityScore - dangerPenalty;

    if (candidateScore > bestScore) {
      bestScore = candidateScore;
      bestSpawn = sp;
    }
  }

  return bestSpawn;
}

// ---------------------------------------------------------------------------
// Match phase & combat attribution controller (V-MODE-003, V-MODE-010..012)
// ---------------------------------------------------------------------------

export interface ApplyHitInput {
  readonly attackerId: string;
  readonly victimId: string;
  readonly damage: number;
  readonly weaponId?: string;
  readonly isBullet?: boolean;
}

export interface ApplyHitResult {
  readonly appliedDamage: number;
  readonly blockedFriendlyFire: boolean;
  readonly killed: boolean;
  readonly creditedKillerId: string | null;
}

function resetParticipantForMatch(p: ParticipantState, tick: number): void {
  p.alive = p.placement === 'active';
  p.health = p.maxHealth;
  p.respawnAtTick = -1;
  p.score = 0;
  p.eliminations = 0;
  p.deaths = 0;
  p.assists = 0;
  p.scoreReachedTick = tick;
  p.damageLog.length = 0;
}

function pruneDamageWindow(log: DamageRecord[], currentTick: number): void {
  const maxAgeTicks = Math.round(DAMAGE_CREDIT_WINDOW_S * TICK_RATE);
  while (log.length > 0 && currentTick - (log[0] as DamageRecord).tick > maxAgeTicks) {
    log.shift();
  }
}

function finishLivePhase(state: MatchRulesState, reason: 'score-limit' | 'time-limit'): void {
  const prev = state.phase;
  if (prev !== 'live') return;

  let winnerPlayerId: string | null = null;
  let winnerTeam: TeamName | null = null;
  let isDraw = false;

  if (state.settings.isTeamMode) {
    const g = state.teamScores.gold;
    const b = state.teamScores.black;
    if (g > b) {
      winnerTeam = 'gold';
    } else if (b > g) {
      winnerTeam = 'black';
    } else {
      // Break level TDM team scores by fewer total team deaths, then earlier tick reaching score.
      let goldDeaths = 0;
      let blackDeaths = 0;
      for (const p of state.participants.values()) {
        if (p.team === 'gold') goldDeaths += p.deaths;
        else if (p.team === 'black') blackDeaths += p.deaths;
      }
      if (goldDeaths < blackDeaths) winnerTeam = 'gold';
      else if (blackDeaths < goldDeaths) winnerTeam = 'black';
      else if (state.teamScoreReachedTick.gold < state.teamScoreReachedTick.black) {
        winnerTeam = 'gold';
      } else if (state.teamScoreReachedTick.black < state.teamScoreReachedTick.gold) {
        winnerTeam = 'black';
      } else {
        isDraw = true;
      }
    }
  } else {
    const ranked = rankFfaParticipants(state.participants.values());
    winnerPlayerId = ranked.winnerId;
    isDraw = ranked.isDraw;
  }

  state.lastMatchWinner = {
    mode: state.settings.mode,
    isDraw,
    winnerPlayerId,
    winnerTeam,
    endReason: reason,
    endTick: state.tick,
    endTimeS: state.tick * TICK_DT,
  };

  state.phase = 'scoreboard';
  state.phaseStartTick = state.tick;
  state.phaseTransitions.push({
    tick: state.tick,
    timeS: state.tick * TICK_DT,
    from: prev,
    to: 'scoreboard',
    matchIndex: state.matchIndex,
    activeArena: state.activeArena,
  });
}

function checkScoreLimitReached(state: MatchRulesState): void {
  if (state.phase !== 'live' || state.settings.scoreLimit <= 0) return;
  const limit = state.settings.scoreLimit;

  if (state.settings.isTeamMode) {
    if (state.teamScores.gold >= limit || state.teamScores.black >= limit) {
      finishLivePhase(state, 'score-limit');
    }
    return;
  }

  for (const p of state.participants.values()) {
    if (p.placement === 'active' && p.eliminations >= limit) {
      finishLivePhase(state, 'score-limit');
      return;
    }
  }
}

function resolveParticipantDeath(
  state: MatchRulesState,
  victim: ParticipantState,
  rawCause: 'weapon' | 'fall' | 'suicide' | 'world',
  explicitAttackerId: string | null,
): string | null {
  victim.alive = false;
  victim.health = 0;
  victim.respawnAtTick =
    state.settings.respawnDelayS > 0
      ? state.tick + Math.round(state.settings.respawnDelayS * TICK_RATE)
      : -1;

  pruneDamageWindow(victim.damageLog, state.tick);

  // Determine credited opponent killer within the 10.0 s attribution window (`V-MODE-011`).
  let creditedKillerId: string | null = null;
  let lastBulletAgeS: number | null = null;

  if (explicitAttackerId !== null && explicitAttackerId !== victim.id) {
    creditedKillerId = explicitAttackerId;
  } else {
    for (let i = victim.damageLog.length - 1; i >= 0; i--) {
      const rec = victim.damageLog[i] as DamageRecord;
      if (rec.attackerId !== victim.id) {
        creditedKillerId = rec.attackerId;
        break;
      }
    }
  }

  for (let i = victim.damageLog.length - 1; i >= 0; i--) {
    const rec = victim.damageLog[i] as DamageRecord;
    if (rec.isBullet && rec.attackerId === creditedKillerId) {
      lastBulletAgeS = (state.tick - rec.tick) * TICK_DT;
      break;
    }
  }

  // Compute assists (>= 25 HP within the 10 s window by attackers other than the killer).
  const damageByAttacker = new Map<string, number>();
  for (let i = 0; i < victim.damageLog.length; i++) {
    const rec = victim.damageLog[i] as DamageRecord;
    if (rec.attackerId !== victim.id && rec.attackerId !== creditedKillerId) {
      damageByAttacker.set(
        rec.attackerId,
        (damageByAttacker.get(rec.attackerId) ?? 0) + rec.damage,
      );
    }
  }
  const assistantIds: string[] = [];
  for (const [aid, totalDmg] of damageByAttacker.entries()) {
    if (totalDmg >= ASSIST_DAMAGE_THRESHOLD_HP) {
      assistantIds.push(aid);
      const assistant = state.participants.get(aid);
      if (assistant && state.phase === 'live') {
        assistant.assists += 1;
      }
    }
  }

  victim.damageLog.length = 0;

  if (state.phase === 'live') {
    victim.deaths += 1;

    if (creditedKillerId !== null) {
      const killer = state.participants.get(creditedKillerId);
      if (killer) {
        const sameTeam =
          state.settings.isTeamMode && killer.team !== null && killer.team === victim.team;
        if (!sameTeam) {
          killer.eliminations += 1;
          killer.score += 1;
          killer.scoreReachedTick = state.tick;
          if (state.settings.isTeamMode && killer.team !== null) {
            state.teamScores[killer.team] += 1;
            state.teamScoreReachedTick[killer.team] = state.tick;
          }
        } else {
          // Friendly-fire teamkill penalty when friendlyFire is explicitly enabled
          killer.score -= 1;
          killer.scoreReachedTick = state.tick;
        }
      }
    } else if (!state.settings.isTeamMode) {
      // Unassisted suicide or fatal fall in FFA scores -1 (`V-MODE-010`).
      victim.score -= 1;
      victim.scoreReachedTick = state.tick;
    }

    state.deathLog.push({
      tick: state.tick,
      timeS: state.tick * TICK_DT,
      matchIndex: state.matchIndex,
      victimId: victim.id,
      killerId: creditedKillerId,
      assistantIds,
      cause: creditedKillerId !== null && rawCause === 'fall' ? 'weapon' : rawCause,
      lastBulletAgeS,
    });

    // Auto-balance team sizes on death when disparity >= 2 (`V-MODE-007`).
    if (state.settings.isTeamMode) {
      onParticipantDeathAutoBalance(state, victim.id);
    }

    checkScoreLimitReached(state);
  }

  return creditedKillerId;
}

export interface MatchPhaseController {
  readonly state: MatchRulesState;
  join(
    playerId: string,
    opts?: { name?: string; isBot?: boolean; preferredTeam?: TeamName },
  ): JoinPlacementResult;
  leave(playerId: string): boolean;
  recordWarmupOrLiveShot(shooterId: string): void;
  applyHit(input: ApplyHitInput): ApplyHitResult;
  applyFallOrSelfDeath(victimId: string, cause?: 'fall' | 'suicide' | 'world'): string | null;
  stepTick(): MatchModePhase;
  stepTicks(count: number): MatchModePhase;
  getPhaseRemainingSeconds(): number | null;
}

/**
 * Creates the deterministic 60 Hz match phase & mode rules controller (`V-MODE-003`, `V-MODE-005`,
 * `V-MODE-007`, `V-MODE-010`, `V-MODE-011`, `V-MODE-012`).
 */
export function createMatchPhaseController(
  settingsInput: RoomSettingsInput | ResolvedRoomSettings = {},
  weatherSnapshot?: WeatherProviderSnapshot | null,
): MatchPhaseController {
  const settings: ResolvedRoomSettings =
    'hasMatchPhases' in settingsInput && 'resolvedWeather' in settingsInput
      ? settingsInput
      : resolveRoomSettings(settingsInput, undefined, weatherSnapshot);

  const rng = new Rng((settings.seed ^ 0x9e37_79b9) >>> 0);
  const initialPhase: MatchModePhase = settings.hasMatchPhases ? 'warmup' : 'open';

  const state: MatchRulesState = {
    settings,
    rng,
    tick: 0,
    matchIndex: 0,
    phase: initialPhase,
    phaseStartTick: 0,
    activeArena: settings.activeArena,
    participants: new Map(),
    teamScores: { gold: 0, black: 0 },
    teamScoreReachedTick: { gold: 0, black: 0 },
    friendlyFireBlockedHits: 0,
    warmupShotsFired: 0,
    phaseTransitions: [],
    deathLog: [],
    lastMatchWinner: null,
  };

  const warmupTicks = Math.round(WARMUP_DURATION_S * TICK_RATE);
  const scoreboardTicks = Math.round(SCOREBOARD_DURATION_S * TICK_RATE);

  function transitionToLive(): void {
    const prev = state.phase;
    state.phase = 'live';
    state.phaseStartTick = state.tick;
    state.teamScores.gold = 0;
    state.teamScores.black = 0;
    state.teamScoreReachedTick.gold = state.tick;
    state.teamScoreReachedTick.black = state.tick;
    for (const p of state.participants.values()) {
      resetParticipantForMatch(p, state.tick);
    }
    state.phaseTransitions.push({
      tick: state.tick,
      timeS: state.tick * TICK_DT,
      from: prev,
      to: 'live',
      matchIndex: state.matchIndex,
      activeArena: state.activeArena,
    });
  }

  function rolloverToNextWarmup(): void {
    const prev = state.phase;
    state.matchIndex += 1;
    if (state.settings.arenaSelection === 'random') {
      state.activeArena = pickRandomArena(state.rng, state.activeArena);
    }
    state.phase = 'warmup';
    state.phaseStartTick = state.tick;
    state.teamScores.gold = 0;
    state.teamScores.black = 0;
    state.teamScoreReachedTick.gold = state.tick;
    state.teamScoreReachedTick.black = state.tick;

    // Activate any players who joined during scoreboard or queued for next match (`V-MODE-003`).
    for (const p of state.participants.values()) {
      p.placement = 'active';
      resetParticipantForMatch(p, state.tick);
    }

    state.phaseTransitions.push({
      tick: state.tick,
      timeS: state.tick * TICK_DT,
      from: prev,
      to: 'warmup',
      matchIndex: state.matchIndex,
      activeArena: state.activeArena,
    });
  }

  return {
    state,
    join(playerId, opts = {}) {
      const placementInfo = resolveJoinPlacement(state, playerId, opts.preferredTeam);
      const participant: ParticipantState = {
        id: playerId,
        name: opts.name ?? playerId,
        isBot: Boolean(opts.isBot),
        team: placementInfo.team,
        placement: placementInfo.placement,
        alive: placementInfo.placement === 'active' && state.phase !== 'scoreboard',
        health: 100,
        maxHealth: 100,
        respawnAtTick: -1,
        score: 0,
        eliminations: 0,
        deaths: 0,
        assists: 0,
        scoreReachedTick: state.tick,
        damageLog: [],
      };
      state.participants.set(playerId, participant);
      return placementInfo;
    },

    leave(playerId) {
      return state.participants.delete(playerId);
    },

    recordWarmupOrLiveShot(_shooterId) {
      if (state.phase === 'warmup') {
        state.warmupShotsFired += 1;
      }
    },

    applyHit(input) {
      if (state.phase === 'scoreboard') {
        return {
          appliedDamage: 0,
          blockedFriendlyFire: false,
          killed: false,
          creditedKillerId: null,
        };
      }
      const attacker = state.participants.get(input.attackerId);
      const victim = state.participants.get(input.victimId);
      if (!attacker || !victim?.alive || victim.placement !== 'active') {
        return {
          appliedDamage: 0,
          blockedFriendlyFire: false,
          killed: false,
          creditedKillerId: null,
        };
      }

      // Friendly fire protection in TDM / team modes (`V-MODE-012`).
      if (
        attacker.id !== victim.id &&
        state.settings.isTeamMode &&
        attacker.team !== null &&
        attacker.team === victim.team &&
        !state.settings.friendlyFire
      ) {
        state.friendlyFireBlockedHits += 1;
        return {
          appliedDamage: 0,
          blockedFriendlyFire: true,
          killed: false,
          creditedKillerId: null,
        };
      }

      const rawDamage = Math.max(0, input.damage);
      if (rawDamage <= 0) {
        return {
          appliedDamage: 0,
          blockedFriendlyFire: false,
          killed: false,
          creditedKillerId: null,
        };
      }

      if (state.phase === 'warmup') {
        // Players move and shoot in warmup, but nothing scores (`V-MODE-003`).
        state.warmupShotsFired += 1;
        const applied = Math.min(victim.health, rawDamage);
        victim.health -= applied;
        if (victim.health <= 0) {
          victim.health = victim.maxHealth;
        }
        return {
          appliedDamage: applied,
          blockedFriendlyFire: false,
          killed: false,
          creditedKillerId: null,
        };
      }

      // Live or open session
      pruneDamageWindow(victim.damageLog, state.tick);
      if (attacker.id !== victim.id) {
        victim.damageLog.push({
          attackerId: attacker.id,
          weaponId: input.weaponId ?? 'm4a1',
          damage: rawDamage,
          tick: state.tick,
          isBullet: input.isBullet !== false,
        });
      }

      const applied = Math.min(victim.health, rawDamage);
      victim.health -= applied;
      if (victim.health <= 0) {
        const cause = attacker.id === victim.id ? 'suicide' : 'weapon';
        const creditedKillerId = resolveParticipantDeath(
          state,
          victim,
          cause,
          attacker.id === victim.id ? null : attacker.id,
        );
        return {
          appliedDamage: applied,
          blockedFriendlyFire: false,
          killed: true,
          creditedKillerId,
        };
      }

      return {
        appliedDamage: applied,
        blockedFriendlyFire: false,
        killed: false,
        creditedKillerId: null,
      };
    },

    applyFallOrSelfDeath(victimId, cause = 'fall') {
      if (state.phase === 'scoreboard' || state.phase === 'warmup') return null;
      const victim = state.participants.get(victimId);
      if (!victim?.alive || victim.placement !== 'active') return null;
      return resolveParticipantDeath(state, victim, cause, null);
    },

    stepTick() {
      state.tick += 1;

      if (!state.settings.hasMatchPhases) {
        for (const p of state.participants.values()) {
          if (!p.alive && p.respawnAtTick >= 0 && state.tick >= p.respawnAtTick) {
            p.alive = true;
            p.health = p.maxHealth;
            p.respawnAtTick = -1;
          }
        }
        return state.phase;
      }

      if (state.phase === 'warmup') {
        if (state.tick - state.phaseStartTick >= warmupTicks) {
          transitionToLive();
        }
        return state.phase;
      }

      if (state.phase === 'live') {
        // Process scheduled respawns and passive health regeneration.
        for (const p of state.participants.values()) {
          if (p.placement !== 'active') continue;
          if (!p.alive && p.respawnAtTick >= 0 && state.tick >= p.respawnAtTick) {
            p.alive = true;
            p.health = p.maxHealth;
            p.respawnAtTick = -1;
          } else if (p.alive && state.settings.regenEnabled && p.health < p.maxHealth) {
            const lastDmg = p.damageLog[p.damageLog.length - 1];
            if (!lastDmg || state.tick - lastDmg.tick >= 4 * TICK_RATE) {
              p.health = Math.min(p.maxHealth, p.health + 25 * TICK_DT);
            }
          }
        }

        const liveDurationTicks = Math.round(state.settings.timeLimitS * TICK_RATE);
        if (liveDurationTicks > 0 && state.tick - state.phaseStartTick >= liveDurationTicks) {
          finishLivePhase(state, 'time-limit');
        }
        return state.phase;
      }

      if (state.phase === 'scoreboard') {
        if (state.tick - state.phaseStartTick >= scoreboardTicks) {
          rolloverToNextWarmup();
        }
      }

      return state.phase;
    },

    stepTicks(count) {
      for (let i = 0; i < count; i++) {
        this.stepTick();
      }
      return state.phase;
    },

    getPhaseRemainingSeconds() {
      if (!state.settings.hasMatchPhases) return null;
      const elapsedTicks = state.tick - state.phaseStartTick;
      if (state.phase === 'warmup') {
        return Math.max(0, (warmupTicks - elapsedTicks) * TICK_DT);
      }
      if (state.phase === 'live') {
        const liveTicks = Math.round(state.settings.timeLimitS * TICK_RATE);
        return Math.max(0, (liveTicks - elapsedTicks) * TICK_DT);
      }
      if (state.phase === 'scoreboard') {
        return Math.max(0, (scoreboardTicks - elapsedTicks) * TICK_DT);
      }
      return null;
    },
  };
}
