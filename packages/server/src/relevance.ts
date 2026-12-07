/**
 * Server-side per-client entity & event relevance filter (`V-NET-033`, `V-NET-049`, `V-NET-055`).
 *
 * Per-recipient update tiers on the 60 Hz server loop (snapshots emitted at 30 Hz on even ticks):
 * - `full` (30 Hz, full state): entities within 250 m, potentially visible (LOS/PVS), audible
 *   within their sound reveal radius, or revealed by a mode rule.
 * - `minimap` (5 Hz, position-only): teammates outside the full-rate set (`> 250 m`, unseen,
 *   inaudible), emitted every 12 server ticks (every 6th snapshot) with combat/pose detail stripped.
 * - `omitted` (0 Hz): non-teammate entities outside 250 m that are neither visible nor audible.
 * - Global events (`destruction`, `weather`, `elimination`, `match`) always reach every client
 *   regardless of distance.
 *
 * Steady-state `filterSnapshotForClient` writes into caller-owned pre-allocated pools with zero
 * per-tick heap allocations.
 */
import { MAX_EVENTS_PER_SNAPSHOT, SNAPSHOT_INTERVAL_TICKS } from '@folktown/shared/net';

export const SERVER_TICK_HZ = 60;
export const RELEVANCE_NEAR_METERS = 250;
export const RELEVANCE_NEAR_SQ = RELEVANCE_NEAR_METERS * RELEVANCE_NEAR_METERS;
export const SNAPSHOT_FULL_HZ = SERVER_TICK_HZ / SNAPSHOT_INTERVAL_TICKS; // 30 Hz
export const TEAMMATE_MINIMAP_HZ = 5;
export const TEAMMATE_MINIMAP_SNAPSHOT_STRIDE = SNAPSHOT_FULL_HZ / TEAMMATE_MINIMAP_HZ; // 6 snapshots
export const TEAMMATE_MINIMAP_INTERVAL_TICKS =
  SNAPSHOT_INTERVAL_TICKS * TEAMMATE_MINIMAP_SNAPSHOT_STRIDE; // 12 ticks
export const DEFAULT_MAX_RELEVANT_ENTITIES = 104; // 16 players + 64 NPCs + 24 vehicles

export type RelevanceTier = 'full' | 'minimap' | 'omitted';
export type EntityDomain = 'player' | 'npc' | 'vehicle';

export const RelevanceEventKind = {
  DESTRUCTION: 'destruction',
  WEATHER: 'weather',
  ELIMINATION: 'elimination',
  MATCH: 'match',
  HIT: 'hit',
  FOOTSTEP: 'footstep',
  GUNFIRE: 'gunfire',
  LOCAL: 'local',
} as const;
export type RelevanceEventKind = (typeof RelevanceEventKind)[keyof typeof RelevanceEventKind];

export interface RelevanceObserver {
  readonly id: number;
  /** Team index (`>= 0` in team modes; `< 0` or `null` in FFA / unaffiliated). */
  readonly team: number | null;
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface RelevanceEntity {
  readonly domain?: EntityDomain;
  readonly id: number;
  /** Team index (`>= 0` for teammates; `< 0`, `null`, or omitted for enemies/neutral/FFA). */
  readonly team?: number | null;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw?: number;
  readonly pitch?: number;
  readonly crouch?: boolean;
  readonly ads?: boolean;
  readonly weapon?: number;
  readonly inPlay?: boolean;
  readonly attacks?: number;
  readonly reloading?: boolean;
  readonly protection?: boolean;
  /** Active sound reveal radius in metres (`> 0` while emitting footsteps, gunfire, horn, etc.). */
  readonly audibleRadius?: number;
  /** True when a game-mode rule explicitly reveals the entity (objective carrier, scan, etc.). */
  readonly ruleRevealed?: boolean;
}

export interface FilteredEntityRecord {
  domain: EntityDomain;
  id: number;
  tier: 'full' | 'minimap';
  /** True for 5 Hz far-teammate records where non-position combat detail is stripped. */
  positionOnly: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  crouch: boolean;
  ads: boolean;
  weapon: number;
  inPlay: boolean;
  attacks: number;
  reloading: boolean;
  protection: boolean;
}

export interface RelevanceEvent {
  readonly kind: RelevanceEventKind;
  readonly x?: number;
  readonly y?: number;
  readonly z?: number;
  /** Audible/spatial delivery radius for local events (`<= 0` or omitted uses `nearRadiusMeters`). */
  readonly radius?: number;
  /** Target player id (always receives personal hit/state events). */
  readonly targetId?: number;
  /** Actor player id (always receives own hit-marker feedback). */
  readonly actorId?: number;
  /** Optional compact identifier (e.g. broken collider index, weather preset, weapon id). */
  readonly payloadId?: number;
}

export interface FilteredEventRecord {
  kind: RelevanceEventKind;
  x: number;
  y: number;
  z: number;
  hasPosition: boolean;
  radius: number;
  targetId: number;
  actorId: number;
  payloadId: number;
}

export interface FilteredClientSnapshot {
  tick: number;
  isSnapshotTick: boolean;
  isMinimapTick: boolean;
  entityCount: number;
  readonly entities: readonly FilteredEntityRecord[];
  eventCount: number;
  readonly events: readonly FilteredEventRecord[];
}

export interface RelevanceOptions {
  /** Line-of-sight / PVS predicate (`true` when `entity` is potentially visible to `observer`). */
  readonly potentiallyVisible?: (observer: RelevanceObserver, entity: RelevanceEntity) => boolean;
  /** Full-rate proximity threshold in metres (defaults to `RELEVANCE_NEAR_METERS = 250`). */
  readonly nearRadiusMeters?: number;
  /** Measure 3D Euclidean distance (`true`, default) or horizontal XZ distance (`false`). */
  readonly use3dDistance?: boolean;
  /** Skip `'player'` entity whose `id === observer.id` (`true`, default). */
  readonly excludeObserverSelf?: boolean;
}

export function createFilteredEntityRecord(): FilteredEntityRecord {
  return {
    domain: 'player',
    id: 0,
    tier: 'full',
    positionOnly: false,
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    pitch: 0,
    crouch: false,
    ads: false,
    weapon: 0,
    inPlay: true,
    attacks: 0,
    reloading: false,
    protection: false,
  };
}

export function createFilteredEventRecord(): FilteredEventRecord {
  return {
    kind: RelevanceEventKind.LOCAL,
    x: 0,
    y: 0,
    z: 0,
    hasPosition: false,
    radius: 0,
    targetId: -1,
    actorId: -1,
    payloadId: 0,
  };
}

/** Allocates one reusable per-client filtered snapshot buffer (`0` steady-state allocations). */
export function createFilteredClientSnapshot(
  maxEntities = DEFAULT_MAX_RELEVANT_ENTITIES,
  maxEvents = MAX_EVENTS_PER_SNAPSHOT,
): FilteredClientSnapshot {
  return {
    tick: 0,
    isSnapshotTick: false,
    isMinimapTick: false,
    entityCount: 0,
    entities: Array.from({ length: maxEntities }, createFilteredEntityRecord),
    eventCount: 0,
    events: Array.from({ length: maxEvents }, createFilteredEventRecord),
  };
}

function distanceSq(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  use3d: boolean,
): number {
  const dx = bx - ax;
  const dz = bz - az;
  if (!use3d) return dx * dx + dz * dz;
  const dy = by - ay;
  return dx * dx + dy * dy + dz * dz;
}

function areTeammates(observerTeam: number | null, entityTeam: number | null | undefined): boolean {
  return (
    observerTeam !== null &&
    observerTeam >= 0 &&
    entityTeam !== undefined &&
    entityTeam !== null &&
    entityTeam >= 0 &&
    observerTeam === entityTeam
  );
}

/**
 * Classifies an entity's relevance to `observer` (`'full'`, `'minimap'`, or `'omitted'`) per `V-NET-033`.
 */
export function classifyEntityRelevance(
  observer: RelevanceObserver,
  entity: RelevanceEntity,
  opts?: RelevanceOptions,
): RelevanceTier {
  const domain = entity.domain ?? 'player';
  if (opts?.excludeObserverSelf !== false && domain === 'player' && entity.id === observer.id) {
    return 'omitted';
  }
  if (entity.inPlay === false && !areTeammates(observer.team, entity.team)) {
    return 'omitted';
  }

  const nearM = opts?.nearRadiusMeters ?? RELEVANCE_NEAR_METERS;
  const nearSq = nearM * nearM;
  const use3d = opts?.use3dDistance !== false;
  const dSq = distanceSq(observer.x, observer.y, observer.z, entity.x, entity.y, entity.z, use3d);

  if (dSq <= nearSq) return 'full';
  if (entity.ruleRevealed === true) return 'full';
  if (entity.audibleRadius !== undefined && entity.audibleRadius > 0) {
    if (dSq <= entity.audibleRadius * entity.audibleRadius) return 'full';
  }
  if (opts?.potentiallyVisible?.(observer, entity)) {
    return 'full';
  }

  if (areTeammates(observer.team, entity.team)) {
    return 'minimap';
  }
  return 'omitted';
}

/** True when `event` must be delivered to `observer` (`V-NET-033`). */
export function isEventRelevantToObserver(
  observer: RelevanceObserver,
  event: RelevanceEvent,
  opts?: RelevanceOptions,
): boolean {
  // Destruction, weather, match-state, and elimination feed events always reach every client.
  if (
    event.kind === RelevanceEventKind.DESTRUCTION ||
    event.kind === RelevanceEventKind.WEATHER ||
    event.kind === RelevanceEventKind.ELIMINATION ||
    event.kind === RelevanceEventKind.MATCH
  ) {
    return true;
  }
  if (event.targetId !== undefined && event.targetId === observer.id) return true;
  if (event.actorId !== undefined && event.actorId === observer.id) return true;

  if (event.x === undefined || event.z === undefined) {
    return true;
  }
  const maxR =
    event.radius !== undefined && event.radius > 0
      ? event.radius
      : (opts?.nearRadiusMeters ?? RELEVANCE_NEAR_METERS);
  const use3d = opts?.use3dDistance !== false;
  const dSq = distanceSq(
    observer.x,
    observer.y,
    observer.z,
    event.x,
    event.y ?? observer.y,
    event.z,
    use3d,
  );
  return dSq <= maxR * maxR;
}

/**
 * Populates `out` with the entities and events visible/relevant to `observer` at server `tick`
 * (`60 Hz` tick counter: full-rate snapshots on `tick % 2 === 0` = `30 Hz`, far-teammate minimap
 * updates on `tick % 12 === 0` = `5 Hz`). Zero heap allocations.
 */
export function filterSnapshotForClient(
  tick: number,
  observer: RelevanceObserver,
  entities: readonly RelevanceEntity[],
  events: readonly RelevanceEvent[],
  out: FilteredClientSnapshot,
  opts?: RelevanceOptions,
): FilteredClientSnapshot {
  out.tick = tick;
  const isSnapshotTick = tick % SNAPSHOT_INTERVAL_TICKS === 0;
  out.isSnapshotTick = isSnapshotTick;
  if (!isSnapshotTick) {
    out.isMinimapTick = false;
    out.entityCount = 0;
    out.eventCount = 0;
    return out;
  }

  const isMinimapTick = tick % TEAMMATE_MINIMAP_INTERVAL_TICKS === 0;
  out.isMinimapTick = isMinimapTick;

  const maxEntities = out.entities.length;
  let entityOutCount = 0;
  for (let i = 0; i < entities.length && entityOutCount < maxEntities; i++) {
    const entity = entities[i];
    if (entity === undefined) continue;
    const tier = classifyEntityRelevance(observer, entity, opts);
    if (tier === 'omitted') continue;
    if (tier === 'minimap' && !isMinimapTick) continue;

    const dst = out.entities[entityOutCount++];
    if (dst === undefined) break;
    dst.domain = entity.domain ?? 'player';
    dst.id = entity.id;
    dst.tier = tier;
    dst.x = entity.x;
    dst.y = entity.y;
    dst.z = entity.z;
    dst.inPlay = entity.inPlay ?? true;

    if (tier === 'minimap') {
      dst.positionOnly = true;
      dst.yaw = 0;
      dst.pitch = 0;
      dst.crouch = false;
      dst.ads = false;
      dst.weapon = 0;
      dst.attacks = 0;
      dst.reloading = false;
      dst.protection = false;
    } else {
      dst.positionOnly = false;
      dst.yaw = entity.yaw ?? 0;
      dst.pitch = entity.pitch ?? 0;
      dst.crouch = entity.crouch ?? false;
      dst.ads = entity.ads ?? false;
      dst.weapon = entity.weapon ?? 0;
      dst.attacks = entity.attacks ?? 0;
      dst.reloading = entity.reloading ?? false;
      dst.protection = entity.protection ?? false;
    }
  }
  out.entityCount = entityOutCount;

  const maxEvents = out.events.length;
  let eventOutCount = 0;
  for (let i = 0; i < events.length && eventOutCount < maxEvents; i++) {
    const ev = events[i];
    if (ev === undefined) continue;
    if (!isEventRelevantToObserver(observer, ev, opts)) continue;

    const dstEv = out.events[eventOutCount++];
    if (dstEv === undefined) break;
    dstEv.kind = ev.kind;
    if (ev.x !== undefined && ev.z !== undefined) {
      dstEv.hasPosition = true;
      dstEv.x = ev.x;
      dstEv.y = ev.y ?? 0;
      dstEv.z = ev.z;
    } else {
      dstEv.hasPosition = false;
      dstEv.x = 0;
      dstEv.y = 0;
      dstEv.z = 0;
    }
    dstEv.radius = ev.radius ?? 0;
    dstEv.targetId = ev.targetId ?? -1;
    dstEv.actorId = ev.actorId ?? -1;
    dstEv.payloadId = ev.payloadId ?? 0;
  }
  out.eventCount = eventOutCount;

  return out;
}
