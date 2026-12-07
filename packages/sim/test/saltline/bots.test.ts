// Bot brains (src/saltline/bots.ts) in a room in miniature that steps them as the server does:
// every seat's command is written first (a bot's by `Bot.think`), then stepPlayer and stepWeapon
// run it, and hitscan resolves the attacks against the poses of the previous tick. Covers engaging
// a visible target and holding off without one, aiming at a crouched target, hiding mid-burst,
// roaming and replanning, the arena edge, teams, reloads and the sidearm, provocation and hearing,
// the director, idling, staggered planning, determinism and the cost of a think.
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  applyBotDifficultyToPlayer,
  attackHearingRadius,
  BOT_DIFFICULTIES,
  BOT_HEAR_QUIET_METERS,
  BOT_HEAR_UNSUPPRESSED_METERS,
  BOT_TUNE,
  Bot,
  type BotDifficulty,
  BotDirector,
  BotMode,
  type BotOptions,
  type BotView,
  botDifficultyPreset,
  createBotTune,
  createBotTuneForDifficulty,
  createPlayerTuningForDifficulty,
  DIFFICULTY_PRESETS,
  isBotDifficulty,
} from '../../src/saltline/bots.ts';
import {
  BODY_BOTTOM,
  BODY_TOP,
  createHitPose,
  crouchAmount,
  type HitPose,
} from '../../src/saltline/hitbox.ts';
import { createHitscanResult, HitscanKind, resolveAttack } from '../../src/saltline/hitscan.ts';
import {
  clearMatchEvents,
  createMatch,
  createMatchRules,
  EliminationCause,
  joinMatch,
  MatchEventType,
  matchDamage,
  stepMatch,
} from '../../src/saltline/match.ts';
import { createNavPoint, Nav, type NavCircle } from '../../src/saltline/nav.ts';
import { damagePlayer, stepPlayer } from '../../src/saltline/player.ts';
import { Rng } from '../../src/saltline/rng.ts';
import {
  createPlayerState,
  createStepEvents,
  type PlayerState,
  resetPlayer,
  type StepEvents,
} from '../../src/saltline/state.ts';
import {
  DEFAULT_TUNING,
  tuningWithWeaponMobility,
  weaponMobility,
} from '../../src/saltline/tuning.ts';
import { Btn, type Command, createCommand, TICK_DT, TICK_RATE } from '../../src/saltline/types.ts';
import { type AttackEvent, Slot, stepWeapon } from '../../src/saltline/weapons.ts';
import { createWorld, type World } from '../../src/saltline/world.ts';
import { buildNav, type NavFootprint } from './helpers/world-bake.ts';

const T = DEFAULT_TUNING;
/** Ticks per second. */
const S = TICK_RATE;
/** Ticks from elimination to respawn. */
const RESPAWN_TICKS = 60;
/** Where bots aim on a standing player, above the feet. */
const CHEST = 1.15;

interface Wall {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  h: number;
}

function wall(x0: number, z0: number, x1: number, z1: number, h = 3): Wall {
  return { x0, z0, x1, z1, h };
}

/** Four 3 m walls round the square (x0..x1, z0..z1): whoever stands inside can't be seen. */
function enclosure(x0: number, z0: number, x1: number, z1: number, t = 0.4): Wall[] {
  return [
    wall(x0 - t, z0 - t, x0, z1 + t),
    wall(x1, z0 - t, x1 + t, z1 + t),
    wall(x0, z0 - t, x1, z0),
    wall(x0, z1, x1, z1 + t),
  ];
}

/** Walls that break sight lines in a 30 to 40 m arena round the origin (one is low cover). */
const YARD: readonly Wall[] = [
  wall(-2, -12, 2, -4),
  wall(8, 8, 14, 10),
  wall(-14, 6, -8, 8, 1.2),
  wall(20, -16, 22, -6),
];

/** The yaw that faces from (x, z) towards (tx, tz): forward is (-sin yaw, -cos yaw). */
function facing(x: number, z: number, tx = 0, tz = 0): number {
  return Math.atan2(x - tx, z - tz);
}

/** Four corners of the yard, facing its centre. */
const CORNERS: readonly [number, number][] = [
  [-12, -12],
  [12, -12],
  [-12, 12],
  [12, 12],
];

/** Flat ground at 0 with walls, and the nav grid the game's own buildNav makes of them. */
function level(walls: readonly Wall[], half = 60): { world: World; nav: Nav } {
  const world = createWorld({
    bounds: { min: { x: -half, y: -10, z: -half }, max: { x: half, y: 50, z: half } },
    quayX: 1e4,
  });
  const footprints: NavFootprint[] = [];
  for (const w of walls) {
    world.addBox([w.x0, 0, w.z0], [w.x1, w.h, w.z1]);
    footprints.push({
      poly: [w.x0, w.z0, w.x1, w.z0, w.x1, w.z1, w.x0, w.z1],
      minX: w.x0,
      maxX: w.x1,
      minZ: w.z0,
      maxZ: w.z1,
    });
  }
  const zone = { minX: -half, minZ: -half, maxX: half, maxZ: half };
  const g = buildNav({ bounds: zone, footprints, trees: [] })._grid();
  const nav = new Nav({
    minX: g.minX,
    minZ: g.minZ,
    cell: g.cell,
    w: g.w,
    h: g.h,
    blocked: g.blocked.slice(),
    zone,
  });
  return { world, nav };
}

interface ArenaSetup {
  walls?: readonly Wall[];
  /** The match's arena; default a 40 m circle round the origin. */
  arena?: NavCircle | null;
  seats?: number;
  seed?: number;
  /** Hits cost health, and players out of play respawn after RESPAWN_TICKS. */
  lethal?: boolean;
}

/** A room in miniature: seats, the room's step order, hits and respawns. */
class Arena implements BotView {
  tick = 0;
  active = true;
  readonly world: World;
  readonly nav: Nav;
  arena: NavCircle | null;
  readonly seats: number;
  readonly seed: number;
  lethal: boolean;
  readonly director: BotDirector;
  readonly players: (PlayerState | null)[] = [];
  readonly bots: (Bot | null)[] = [];
  readonly teams: Int32Array;
  readonly cmds: Command[] = [];
  readonly attackers: Int32Array;
  readonly attacks: Int32Array;
  readonly hits: Int32Array;
  readonly damage: Float64Array;
  readonly eliminations: Int32Array;
  /** After a seat's command is written (and its seq set), before any seat steps. */
  onCommand: ((slot: number, cmd: Command) => void) | null = null;
  /** After an attack is resolved; target is -1 unless a player was hit. */
  onAttack: ((slot: number, a: AttackEvent, kind: number, target: number) => void) | null = null;
  /** Time every think of a bot in play, in µs. */
  timing = false;
  thinkUs = 0;
  thinks = 0;
  planUs = 0;
  plans = 0;
  maxUs = 0;
  private readonly evs: StepEvents[] = [];
  private readonly poses: HitPose[] = [];
  private readonly down: Int32Array;
  private readonly weaponRng = new Rng();
  private readonly spawnRng: Rng;
  private readonly hit = createHitscanResult();
  private readonly spot = createNavPoint();

  constructor(o: ArenaSetup = {}) {
    const { world, nav } = level(o.walls ?? []);
    this.world = world;
    this.nav = nav;
    this.arena = o.arena === undefined ? { x: 0, z: 0, radius: 40 } : o.arena;
    this.seats = o.seats ?? 8;
    this.seed = o.seed ?? 7;
    this.lethal = o.lethal ?? false;
    this.director = new BotDirector(this.seats);
    this.spawnRng = new Rng(this.seed);
    this.teams = new Int32Array(this.seats).fill(-1);
    this.attackers = new Int32Array(this.seats).fill(-1);
    this.attacks = new Int32Array(this.seats);
    this.hits = new Int32Array(this.seats);
    this.damage = new Float64Array(this.seats);
    this.eliminations = new Int32Array(this.seats);
    this.down = new Int32Array(this.seats);
    for (let i = 0; i < this.seats; i++) {
      this.players.push(null);
      this.bots.push(null);
      this.cmds.push(createCommand());
      this.evs.push(createStepEvents());
      this.poses.push(createHitPose(i));
    }
  }

  player(slot: number): PlayerState | null {
    return this.players[slot] ?? null;
  }

  team(slot: number): number {
    return this.players[slot] ? (this.teams[slot] as number) : -1;
  }

  attacker(slot: number): number {
    return this.attackers[slot] ?? -1;
  }

  /** The player in a taken seat. */
  p(slot: number): PlayerState {
    const p = this.players[slot];
    if (!p) throw new Error(`seat ${slot} is empty`);
    return p;
  }

  /** Seats a player that stands still unless a test moves it. Returns its slot. */
  add(x: number, z: number, yaw = 0, team = -1): number {
    const slot = this.players.indexOf(null);
    if (slot < 0) throw new Error('the room is full');
    const p = createPlayerState(T);
    resetPlayer(p, x, 0, z, yaw, T);
    this.players[slot] = p;
    this.teams[slot] = team;
    return slot;
  }

  addBot(x: number, z: number, yaw = 0, team = -1, opts: BotOptions = {}): Bot {
    const slot = this.add(x, z, yaw, team);
    const bot = new Bot(slot, this.seed, { director: this.director, ...opts });
    this.bots[slot] = bot;
    return bot;
  }

  /** Horizontal distance of a seat's player from (x, z). */
  distance(slot: number, x = 0, z = 0): number {
    const p = this.p(slot);
    return Math.hypot(p.pos.x - x, p.pos.z - z);
  }

  /** One tick in the room's order. */
  step(): void {
    this.tick++;
    const n = this.seats;
    for (let i = 0; i < n; i++) {
      const p = this.players[i];
      const pose = this.poses[i] as HitPose;
      pose.alive = !!p?.alive;
      if (!p) continue;
      pose.team = this.team(i);
      pose.x = p.pos.x;
      pose.y = p.pos.y;
      pose.z = p.pos.z;
      pose.eye = p.eye;
      pose.yaw = p.yaw;
    }
    for (let i = 0; i < n; i++) {
      const p = this.players[i];
      if (!p) continue;
      const cmd = this.cmds[i] as Command;
      cmd.moveX = 0;
      cmd.moveZ = 0;
      cmd.yaw = p.yaw;
      cmd.pitch = p.pitch;
      cmd.buttons = 0;
      const bot = this.bots[i];
      if (bot && this.timing && p.alive) {
        const t0 = performance.now();
        bot.think(p, this, cmd);
        const us = (performance.now() - t0) * 1000;
        this.thinkUs += us;
        this.thinks++;
        this.maxUs = Math.max(this.maxUs, us);
        if ((this.tick + bot.phase) % bot.every === 0) {
          this.planUs += us;
          this.plans++;
        }
      } else if (bot) {
        bot.think(p, this, cmd);
      }
      cmd.seq = this.tick;
      cmd.viewTick = this.tick - 1;
      this.onCommand?.(i, cmd);
    }
    for (let i = 0; i < n; i++) {
      const p = this.players[i];
      if (!p) continue;
      const cmd = this.cmds[i] as Command;
      const ev = this.evs[i] as StepEvents;
      stepPlayer(this.world, p, cmd, T, ev);
      this.weaponRng.seed(this.seed, i, cmd.seq);
      stepWeapon(p, cmd, T, this.weaponRng, ev);
      this.attacks[i] = (this.attacks[i] as number) + ev.attackCount;
    }
    for (let i = 0; i < n; i++) {
      if (!this.players[i]) continue;
      const ev = this.evs[i] as StepEvents;
      for (let k = 0; k < ev.attackCount; k++) {
        const a = ev.attacks[k] as AttackEvent;
        const kind = resolveAttack(this.world, a, T.weapons, this.poses, i, this.team(i), this.hit);
        const target = kind === HitscanKind.PLAYER ? this.hit.target : -1;
        this.onAttack?.(i, a, kind, target);
        const tp = target >= 0 ? this.players[target] : null;
        if (!tp) continue;
        this.hits[i] = (this.hits[i] as number) + 1;
        this.damage[i] = (this.damage[i] as number) + this.hit.damage;
        this.attackers[target] = i;
        if (this.lethal && damagePlayer(tp, this.hit.damage) && !tp.alive) {
          this.eliminations[i] = (this.eliminations[i] as number) + 1;
        }
      }
    }
    for (let i = 0; i < n; i++) {
      const p = this.players[i];
      if (!p || p.alive) {
        this.down[i] = 0;
        continue;
      }
      this.down[i] = (this.down[i] as number) + 1;
      if ((this.down[i] as number) >= RESPAWN_TICKS) this.respawn(i);
    }
  }

  /** Steps up to `ticks` times, stopping after a step where `until` returns true; the steps run. */
  run(ticks: number, until?: () => boolean): number {
    for (let i = 1; i <= ticks; i++) {
      this.step();
      if (until?.()) return i;
    }
    return ticks;
  }

  private respawn(i: number): void {
    const a = this.arena;
    const pt = this.spot;
    this.nav.randomPoint(a ? a.x : 0, a ? a.z : 0, a ? a.radius * 0.7 : 20, this.spawnRng, pt, a);
    resetPlayer(this.p(i), pt.x, 0, pt.z, this.spawnRng.range(-Math.PI, Math.PI), T);
    this.attackers[i] = -1;
    this.down[i] = 0;
    this.bots[i]?.reset();
  }
}

/** Angle (rad) between an attack and the line from its origin to a standing player's chest. */
function offAim(a: AttackEvent, p: PlayerState): number {
  const dx = p.pos.x - a.origin.x;
  const dy = p.pos.y + CHEST - a.origin.y;
  const dz = p.pos.z - a.origin.z;
  const dot = (a.dir.x * dx + a.dir.y * dy + a.dir.z * dz) / Math.hypot(dx, dy, dz);
  return Math.acos(Math.min(1, Math.max(-1, dot)));
}

/** FNV-1a over the two 32-bit halves of each float64. */
class Hash {
  value = 0x811c9dc5;
  private readonly f = new Float64Array(1);
  private readonly u = new Uint32Array(this.f.buffer);

  add(v: number): void {
    this.f[0] = v;
    this.value = Math.imul(this.value ^ (this.u[0] as number), 0x01000193) >>> 0;
    this.value = Math.imul(this.value ^ (this.u[1] as number), 0x01000193) >>> 0;
  }
}

function sum(a: ArrayLike<number>): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] as number;
  return s;
}

afterEach(() => {
  vi.restoreAllMocks();
});

// ---------------------------------------------------------------------------------------------

describe('bot tune', () => {
  it("keeps the original's BotTune numbers, frozen, with fresh mutable copies", () => {
    expect(BOT_TUNE).toMatchObject({
      reaction: 0.45,
      burst: 3,
      raise: 0.3,
      cooldownMin: 0.9,
      cooldownMax: 1.9,
      rangeMin: 7,
      rangeMax: 26,
      replan: 0.6,
      replanJitter: 0.15,
      runSpeed: 4.4,
      walkSpeed: 1.45,
      strafeSpeed: 2.1,
      turnRate: 7,
      spreadFar: 0.07,
      spreadNear: 0.028,
    });
    expect(Object.isFrozen(BOT_TUNE)).toBe(true);
    const tune = createBotTune();
    expect(tune).toEqual({ ...BOT_TUNE });
    tune.reaction = 1;
    expect(BOT_TUNE.reaction).toBe(0.45);
  });
});

describe('bots: sight and attacks', () => {
  it('turns to a visible target, engages it after the reaction time and hits it', () => {
    const room = new Arena();
    const bot = room.addBot(0, 0, 0); // facing -z
    const target = room.add(15, 0, Math.PI / 2); // 15 m to its right, in the open
    let engagedAt = -1;
    let engageYawOff = Number.NaN;
    let firstAttack = -1;
    let pressed = 0;
    let worstAim = 0;
    room.onCommand = (slot, cmd) => {
      if (slot === bot.slot && (cmd.buttons & Btn.ATTACK) !== 0) pressed++;
    };
    room.onAttack = (slot, a) => {
      if (slot !== bot.slot) return;
      if (firstAttack < 0) firstAttack = room.tick;
      worstAim = Math.max(worstAim, offAim(a, room.p(target)));
    };
    room.run(20 * S, () => {
      if (engagedAt < 0 && bot.mode === BotMode.ENGAGE) {
        engagedAt = room.tick;
        const me = room.p(bot.slot);
        const there = room.p(target);
        const off = me.yaw - facing(me.pos.x, me.pos.z, there.pos.x, there.pos.z);
        engageYawOff = Math.abs(Math.atan2(Math.sin(off), Math.cos(off)));
      }
      return false;
    });
    const attacks = room.attacks[bot.slot] as number;
    const hits = room.hits[bot.slot] as number;
    console.info(
      `bot vs a still target 15 m away, 20 s: engaged at tick ${engagedAt} ` +
        `(${engageYawOff.toFixed(3)} rad off facing it), first attack at ${firstAttack}, ` +
        `${hits}/${attacks} hits (${((100 * hits) / attacks).toFixed(0)}%), ` +
        `worst aim ${worstAim.toFixed(3)} rad`,
    );
    // Engaged once the target stayed in sight for the reaction time (plans every 3 ticks). The
    // roaming bot turned to face the target it saw meanwhile, rather than walk it out of view.
    expect(engagedAt).toBeGreaterThanOrEqual(BOT_TUNE.reaction * S - BOT_TUNE.thinkEvery);
    expect(engagedAt).toBeLessThan((BOT_TUNE.reaction + 0.5) * S);
    expect(engageYawOff).toBeLessThan(0.2);
    expect(bot.target).toBe(target);
    // Then it turned, raised and attacked through stepWeapon, one primary ammo per attack.
    expect(firstAttack - engagedAt).toBeGreaterThanOrEqual(
      BOT_TUNE.raise * S - BOT_TUNE.thinkEvery,
    );
    expect(pressed).toBeGreaterThan(0);
    expect(attacks).toBeGreaterThanOrEqual(BOT_TUNE.burst);
    const w = room.p(bot.slot).weapon;
    expect(w.primaryAmmo + w.primaryReserve).toBe(
      T.weapons.primary.magSize + T.weapons.primary.reserve - attacks,
    );
    expect(hits).toBeGreaterThan(0);
    expect(worstAim).toBeLessThan(0.2);
  });

  it('aims mid-body at a crouched target, as low as its body volume drops, and hits it', () => {
    const room = new Arena();
    const bot = room.addBot(0, 0, 0); // facing -z
    const target = room.add(0, -15); // 15 m ahead, in the open, crouching from the start
    const span = T.move.standEye - T.move.crouchEye;
    let aimed = Number.NaN;
    let crouch = 0;
    let attacked = false;
    room.onCommand = (slot, cmd) => {
      if (slot === target) cmd.buttons |= Btn.CROUCH;
      if (slot !== bot.slot || attacked) return;
      if (bot.attacking) {
        attacked = true;
        return;
      }
      if (bot.mode !== BotMode.ENGAGE) return;
      // Where the bot's aim crosses the target while it raises: eased, before any attack's error.
      const me = room.p(bot.slot);
      const there = room.p(target);
      const d = Math.hypot(there.pos.x - me.pos.x, there.pos.z - me.pos.z);
      aimed = me.pos.y + me.eye + d * Math.tan(cmd.pitch) - there.pos.y;
      crouch = crouchAmount(there.eye, T.move.standEye, T.move.crouchEye);
    };
    room.run(10 * S);
    const attacks = room.attacks[bot.slot] as number;
    const hits = room.hits[bot.slot] as number;
    console.info(
      `bot vs a crouched target 15 m away, 10 s: aimed ${aimed.toFixed(3)} m above its feet ` +
        `(body axis ${BODY_BOTTOM}–${(BODY_TOP - span).toFixed(2)} m), ` +
        `${hits}/${attacks} hits (${((100 * hits) / attacks).toFixed(0)}%)`,
    );
    // Fully crouched, the body volume's top has dropped as far as the eye; so has the aim.
    expect(attacked).toBe(true);
    expect(crouch).toBeGreaterThan(0.99);
    expect(aimed).toBeCloseTo(CHEST - span, 1);
    expect(aimed).toBeGreaterThan(BODY_BOTTOM);
    expect(aimed).toBeLessThan(BODY_TOP - span);
    expect(hits).toBeGreaterThan(0);
  });

  it('never attacks or engages a target it cannot see', () => {
    const room = new Arena({ walls: enclosure(8, 8, 12, 12), arena: { x: 0, z: 0, radius: 30 } });
    const bot = room.addBot(0, 0, facing(0, 0, 10, 10));
    room.add(10, 10); // walled in
    let pressed = 0;
    let engaged = false;
    let targeted = false;
    let closest = Number.POSITIVE_INFINITY;
    room.onCommand = (slot, cmd) => {
      if (slot === bot.slot && (cmd.buttons & Btn.ATTACK) !== 0) pressed++;
    };
    room.run(20 * S, () => {
      if (bot.mode === BotMode.ENGAGE) engaged = true;
      if (bot.target >= 0) targeted = true;
      closest = Math.min(closest, room.distance(bot.slot, 10, 10));
      return false;
    });
    expect(pressed).toBe(0);
    expect(room.attacks[bot.slot]).toBe(0);
    expect(engaged).toBe(false);
    expect(targeted).toBe(false);
    // It went about the arena all the while, and passed near the walls.
    expect(closest).toBeLessThan(10);
  });

  it('stops attacking a target that hides mid-burst, then gives up and searches', () => {
    const room = new Arena({ walls: enclosure(-20, 10, -16, 14) });
    const bot = room.addBot(0, 0, 0);
    const target = room.add(15, 0, Math.PI / 2);
    room.run(20 * S, () => bot.attacking);
    expect(bot.attacking).toBe(true);
    const before = room.attacks[bot.slot] as number;
    resetPlayer(room.p(target), -18, 0, 12, 0, T); // into the enclosure
    const hidAt = room.tick;
    let lastAttack = -1;
    let leftAt = -1;
    room.onAttack = (slot) => {
      if (slot === bot.slot) lastAttack = room.tick;
    };
    room.run(8 * S, () => {
      if (leftAt < 0 && bot.mode !== BotMode.ENGAGE) leftAt = room.tick;
      return false;
    });
    // At most the rest of the burst, which ends within its timeout.
    expect((room.attacks[bot.slot] as number) - before).toBeLessThanOrEqual(BOT_TUNE.burst + 1);
    if (lastAttack >= 0) expect(lastAttack - hidAt).toBeLessThanOrEqual(BOT_TUNE.burstTimeout * S);
    // Out of sight for `loseSight`: it searches where the target was last seen.
    expect(leftAt).toBeGreaterThan(hidAt);
    expect(leftAt - hidAt).toBeGreaterThan(BOT_TUNE.loseSight * S - 2 * BOT_TUNE.thinkEvery);
    expect(leftAt - hidAt).toBeLessThan((BOT_TUNE.loseSight + 0.5) * S);
  });
});

describe('bots: spawn protection', () => {
  it('drops a target that becomes protected, stops attacking, and takes it back after', () => {
    const room = new Arena();
    const bot = room.addBot(0, 0, 0); // facing -z
    const target = room.add(0, -14, 0); // 14 m ahead, in the open
    let atProtected = 0;
    room.onAttack = (slot) => {
      if (slot === bot.slot && room.p(target).invulnerable) atProtected++;
    };
    room.run(10 * S, () => (room.attacks[bot.slot] as number) > 0);
    expect(bot.mode).toBe(BotMode.ENGAGE);
    expect(bot.target).toBe(target);
    // Protected, as after a respawn: no more attacks, and out of ENGAGE at the bot's next plan.
    room.p(target).invulnerable = true;
    const before = room.attacks[bot.slot] as number;
    const protectedAt = room.tick;
    let leftAt = -1;
    room.run(2 * S, () => {
      if (leftAt < 0 && bot.mode !== BotMode.ENGAGE) leftAt = room.tick - protectedAt;
      return false;
    });
    expect(atProtected).toBe(0);
    expect(room.attacks[bot.slot]).toBe(before);
    expect(leftAt).toBeGreaterThan(0);
    expect(leftAt).toBeLessThanOrEqual(bot.every);
    expect(bot.mode).not.toBe(BotMode.ENGAGE);
    // Protection over: the same target again, engaged at once and attacked.
    room.p(target).invulnerable = false;
    const endedAt = room.tick;
    let backAt = -1;
    room.run(10 * S, () => {
      if (backAt < 0 && bot.mode === BotMode.ENGAGE) backAt = room.tick - endedAt;
      return (room.attacks[bot.slot] as number) > before;
    });
    const againAt = room.tick - endedAt;
    console.info(
      `protected target: left ENGAGE ${leftAt} ticks after protection began, re-engaged ` +
        `${backAt} ticks after it ended, attacked again after ${againAt}`,
    );
    expect(bot.target).toBe(target);
    expect(backAt).toBeGreaterThan(0);
    expect(backAt).toBeLessThan(S / 2);
    expect(room.attacks[bot.slot]).toBeGreaterThan(before);
  });

  it('turns on another opponent in view while its target is protected', () => {
    const room = new Arena();
    const bot = room.addBot(0, 0, 0); // facing -z
    const near = room.add(0, -12, 0);
    const far = room.add(9, -18, 0); // farther, also ahead
    room.run(10 * S, () => (room.attacks[bot.slot] as number) > 0);
    expect(bot.target).toBe(near);
    room.p(near).invulnerable = true;
    let atFar = 0;
    let wrong = 0;
    room.onAttack = (slot, a) => {
      if (slot !== bot.slot) return;
      if (bot.target === far && offAim(a, room.p(far)) < 0.2) atFar++;
      else wrong++;
    };
    const protectedAt = room.tick;
    let switchedAt = -1;
    let engagedAt = -1;
    room.run(10 * S, () => {
      if (switchedAt < 0 && bot.target === far) switchedAt = room.tick - protectedAt;
      if (engagedAt < 0 && switchedAt >= 0 && bot.mode === BotMode.ENGAGE) {
        engagedAt = room.tick - protectedAt;
      }
      return atFar >= BOT_TUNE.burst;
    });
    console.info(
      `protected target: switched to the other ${switchedAt} ticks after, engaged it after ` +
        `${engagedAt}, ${atFar} attacks at it by tick ${room.tick - protectedAt}`,
    );
    expect(switchedAt).toBeGreaterThan(0);
    expect(switchedAt).toBeLessThan(S / 2);
    expect(engagedAt).toBeLessThan(S);
    expect(wrong).toBe(0);
    expect(atFar).toBeGreaterThanOrEqual(BOT_TUNE.burst);
  });
});

describe('bots: roaming', () => {
  it('roams the arena on nav paths, replanning as it goes, inside the nav circle', () => {
    const r = 30;
    const room = new Arena({ walls: YARD, arena: { x: 0, z: 0, radius: r } });
    const bot = room.addBot(0, 0, 0);
    const findPath = vi.spyOn(room.nav, 'findPath');
    const goals = new Set<string>();
    let travel = 0;
    let lx = 0;
    let lz = 0;
    let farthest = 0;
    room.run(30 * S, () => {
      const p = room.p(bot.slot);
      travel += Math.hypot(p.pos.x - lx, p.pos.z - lz);
      lx = p.pos.x;
      lz = p.pos.z;
      if (bot.hasGoal) goals.add(`${bot.goal.x.toFixed(3)},${bot.goal.z.toFixed(3)}`);
      for (let i = 0; i < bot.path.length; i++) {
        const x = bot.path.xz[i * 2] as number;
        const z = bot.path.xz[i * 2 + 1] as number;
        farthest = Math.max(farthest, Math.hypot(x, z));
      }
      return false;
    });
    console.info(
      `a lone bot, 30 s: ${findPath.mock.calls.length} paths planned, ${goals.size} goals, ` +
        `${travel.toFixed(1)} m walked, farthest waypoint ${farthest.toFixed(2)} m out`,
    );
    expect(bot.mode).toBe(BotMode.ROAM);
    expect(findPath.mock.calls.length).toBeGreaterThanOrEqual(15);
    expect(goals.size).toBeGreaterThanOrEqual(3);
    expect(travel).toBeGreaterThan(20);
    expect(farthest).toBeLessThanOrEqual(r - BOT_TUNE.navMargin + 1e-9);
  });

  it('plans on its own staggered ticks, and at once after a gap', () => {
    const room = new Arena({ walls: YARD });
    const bots = [
      room.addBot(-6, 0),
      room.addBot(6, 0, 0, -1, { phase: 2 }),
      room.addBot(0, 6, 0, -1, { every: 5, phase: 1 }),
      room.addBot(0, -16),
    ];
    expect(bots.map((b) => [b.every, b.phase])).toEqual([
      [3, 0],
      [3, 2],
      [5, 1],
      [3, 0],
    ]);
    const spies = bots.map((b) =>
      vi.spyOn(b as unknown as { update(...args: unknown[]): void }, 'update'),
    );
    const planned: number[][] = bots.map(() => []);
    const record = () => {
      spies.forEach((spy, i) => {
        const ticks = planned[i] as number[];
        if (spy.mock.calls.length > ticks.length) ticks.push(room.tick);
        expect(spy.mock.calls.length).toBe(ticks.length);
      });
      return false;
    };
    room.run(90, record);
    bots.forEach((b, i) => {
      const ticks = planned[i] as number[];
      expect(ticks[0]).toBe(1); // the first think plans
      for (let k = 1; k < ticks.length; k++) {
        expect(((ticks[k] as number) + b.phase) % b.every).toBe(0);
        expect((ticks[k] as number) - (ticks[k - 1] as number)).toBeLessThanOrEqual(b.every);
      }
      expect(ticks.length).toBeGreaterThanOrEqual(Math.floor(90 / b.every));
    });
    // A skipped stretch (a stalled server): every bot plans on the next tick it gets.
    room.tick += 10;
    record();
    room.step();
    record();
    for (const ticks of planned) expect(ticks[ticks.length - 1]).toBe(room.tick);
  });
});

describe('bots: the arena', () => {
  it('keeps a lethal free-for-all inside the arena', () => {
    const r = 30;
    const room = new Arena({
      walls: YARD,
      arena: { x: 0, z: 0, radius: r },
      lethal: true,
      seed: 5,
    });
    for (const [x, z] of CORNERS) room.addBot(x, z, facing(x, z));
    let farthest = 0;
    room.run(60 * S, () => {
      for (let s = 0; s < room.seats; s++) {
        const p = room.player(s);
        if (p?.alive) farthest = Math.max(farthest, Math.hypot(p.pos.x, p.pos.z));
      }
      return false;
    });
    console.info(
      `4 bots, 60 s in a ${r} m arena: farthest ${farthest.toFixed(2)} m out, ` +
        `${sum(room.attacks)} attacks, ${sum(room.hits)} hits, ${sum(room.eliminations)} eliminations`,
    );
    expect(farthest).toBeLessThan(r);
    expect(sum(room.eliminations)).toBeGreaterThan(0);
  });

  it('walks a bot that finds itself at the edge back in', () => {
    const arena = { x: 10, z: -5, radius: 30 };
    const room = new Arena({ arena });
    const bot = room.addBot(arena.x + 29, arena.z, facing(0, 0, 1, 0)); // at the edge, facing out
    let returned = false;
    const ticks = room.run(8 * S, () => {
      if (bot.returning) returned = true;
      return room.distance(bot.slot, arena.x, arena.z) < 20;
    });
    expect(returned).toBe(true);
    expect(ticks).toBeLessThan(5 * S);
    // And it stops returning once well inside.
    room.run(5 * S);
    expect(bot.returning).toBe(false);
    expect(room.distance(bot.slot, arena.x, arena.z)).toBeLessThan(arena.radius - 2);
  });
});

describe('bots: teams', () => {
  it('never targets a teammate, and turns on an opponent once one appears', () => {
    const room = new Arena();
    const a = room.addBot(-5, 0, facing(-5, 0, 5, 0), 0);
    const b = room.addBot(5, 0, facing(5, 0, -5, 0), 0); // in plain sight of each other
    let pressed = 0;
    let mates = false;
    room.onCommand = (_slot, cmd) => {
      if ((cmd.buttons & Btn.ATTACK) !== 0) pressed++;
    };
    const watch = () => {
      for (const bot of [a, b]) if (bot.target === a.slot || bot.target === b.slot) mates = true;
    };
    room.run(8 * S, () => {
      watch();
      return false;
    });
    expect(pressed).toBe(0);
    expect(mates).toBe(false);
    expect([a.mode, b.mode]).not.toContain(BotMode.ENGAGE);

    const foe = room.add(0, 18, Math.PI, 1);
    const ticks = room.run(15 * S, () => {
      watch();
      return (
        a.target === foe &&
        b.target === foe &&
        (room.hits[a.slot] as number) + (room.hits[b.slot] as number) > 0
      );
    });
    expect(ticks).toBeLessThan(15 * S);
    expect(mates).toBe(false);
    expect(room.attackers[a.slot]).toBe(-1);
    expect(room.attackers[b.slot]).toBe(-1);
  });
});

describe('bots: weapons', () => {
  function loner(ammo: number, reserve: number) {
    const room = new Arena();
    const bot = room.addBot(0, 0, 0);
    const w = room.p(bot.slot).weapon;
    w.primaryAmmo = ammo;
    w.primaryReserve = reserve;
    let buttons = 0;
    room.onCommand = (slot, cmd) => {
      if (slot === bot.slot) buttons |= cmd.buttons;
    };
    return { room, bot, w, buttons: () => buttons };
  }

  it('reloads when the ammo left cannot finish a burst, and when low out of danger', () => {
    const mag = T.weapons.primary.magSize;
    const nearlyEmpty = loner(2, 150);
    nearlyEmpty.room.run(4 * S);
    expect(nearlyEmpty.buttons() & Btn.RELOAD).toBe(Btn.RELOAD);
    expect(nearlyEmpty.w.primaryAmmo).toBe(mag);
    expect(nearlyEmpty.w.primaryReserve).toBe(150 - (mag - 2));

    const low = loner(Math.floor(mag * BOT_TUNE.reloadFraction) - 1, 150);
    low.room.run(S);
    expect(low.buttons() & Btn.RELOAD).toBe(Btn.RELOAD);

    const enough = loner(Math.ceil(mag * BOT_TUNE.reloadFraction) + 1, 150);
    enough.room.run(3 * S);
    expect(enough.buttons() & Btn.RELOAD).toBe(0);
    expect(enough.w.primaryAmmo).toBe(Math.ceil(mag * BOT_TUNE.reloadFraction) + 1);
  });

  it('switches to the sidearm when the primary is out of ammo, and attacks with it', () => {
    const { room, bot, w, buttons } = loner(0, 0);
    room.run(2 * S);
    expect(buttons() & Btn.SLOT2).toBe(Btn.SLOT2);
    expect(w.slot).toBe(Slot.SIDEARM);
    const target = room.add(room.p(bot.slot).pos.x + 12, room.p(bot.slot).pos.z, 0);
    let sidearm = 0;
    let primary = 0;
    room.onAttack = (slot, a) => {
      if (slot !== bot.slot) return;
      if (a.weapon === Slot.SIDEARM) sidearm++;
      else primary++;
    };
    room.run(15 * S, () => (room.hits[bot.slot] as number) > 0);
    expect(bot.target).toBe(target);
    expect(sidearm).toBeGreaterThan(0);
    expect(primary).toBe(0);
    expect(room.hits[bot.slot]).toBeGreaterThan(0);
  });
});

describe('bots: provocation and hearing', () => {
  it('turns on an unseen attacker that damaged it', () => {
    const quiet = new Arena();
    const calm = quiet.addBot(0, 0, 0); // facing -z
    quiet.add(0, 12); // behind it, out of its view cone
    quiet.step();
    expect(calm.target).toBe(-1);
    expect(calm.mode).toBe(BotMode.ROAM);

    const room = new Arena();
    const bot = room.addBot(0, 0, 0);
    const foe = room.add(0, 12);
    damagePlayer(room.p(bot.slot), 10);
    room.attackers[bot.slot] = foe;
    room.step();
    expect(bot.target).toBe(foe);
    expect(bot.mode).toBe(BotMode.INVESTIGATE);
    const ticks = room.run(3 * S, () => bot.mode === BotMode.ENGAGE);
    expect(bot.mode).toBe(BotMode.ENGAGE);
    expect(ticks).toBeLessThan(1.5 * S);
  });

  it('hears an attack behind it and goes to look', () => {
    const room = new Arena();
    const bot = room.addBot(0, 0, 0); // facing -z
    const foe = room.add(0, 25, 0); // behind it, attacking into the sky
    room.onCommand = (slot, cmd) => {
      if (slot !== foe) return;
      cmd.yaw = Math.PI; // facing +z, away from the bot
      cmd.pitch = 1;
      cmd.buttons = room.tick < 30 ? Btn.ATTACK : 0;
    };
    room.run(S, () => bot.target === foe);
    expect(bot.target).toBe(foe);
    expect([BotMode.INVESTIGATE, BotMode.ENGAGE]).toContain(bot.mode);
    room.run(4 * S, () => bot.mode === BotMode.ENGAGE);
    expect(bot.mode).toBe(BotMode.ENGAGE);
  });
});

describe('bots: director', () => {
  it('grants attack tokens per target, with a gap between grants and a limit', () => {
    const d = new BotDirector(8);
    const a = new Bot(0, 1, { director: d });
    const b = new Bot(1, 1, { director: d });
    const c = new Bot(2, 1, { director: d });
    expect(d.bots).toEqual([a, b, c]);
    expect(a.director).toBe(d);

    expect(d.requestToken(a, 5, 10)).toBe(true);
    expect(a.tokenTarget).toBe(5);
    expect(d.tokens[5]).toBe(1);
    expect(d.requestToken(a, 5, 10.1)).toBe(true); // already holds it
    expect(d.tokens[5]).toBe(1);
    expect(d.requestToken(b, 5, 11)).toBe(false); // within tokenGap of the last grant
    expect(d.requestToken(b, 5, 10 + BOT_TUNE.tokenGap)).toBe(true);
    expect(d.tokens[5]).toBe(2);
    expect(d.requestToken(c, 5, 20)).toBe(false); // the target has its most attackers
    expect(d.requestToken(c, 6, 20)).toBe(true); // another target has its own
    d.releaseToken(a);
    expect(a.tokenTarget).toBe(-1);
    expect(d.tokens[5]).toBe(1);
    expect(d.requestToken(c, 5, 21)).toBe(true); // moves c's token from 6 to 5
    expect([d.tokens[5], d.tokens[6]]).toEqual([2, 0]);
    expect(d.requestToken(a, -1, 30)).toBe(false);
    expect(d.requestToken(a, 8, 30)).toBe(false);

    // A crowd (more than `crowd` bots in play) lets more attack one target.
    const crowd = [3, 4, 5].map((s) => new Bot(s, 1, { director: d }));
    for (const bot of [a, b, c, ...crowd]) bot.alive = true;
    expect(d.inPlay()).toBe(BOT_TUNE.crowd + 1);
    expect(d.requestToken(a, 5, 40)).toBe(true);
    expect(d.tokens[5]).toBe(BOT_TUNE.maxTokensCrowd);

    // Leaving frees a bot's token; a reset frees all and forgets the grant times.
    d.remove(b);
    expect(b.director).toBe(null);
    expect(b.tokenTarget).toBe(-1);
    expect(d.tokens[5]).toBe(2);
    d.reset();
    expect(Array.from(d.tokens)).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
    expect([a.tokenTarget, c.tokenTarget]).toEqual([-1, -1]);
    expect(d.requestToken(a, 5, 0)).toBe(true);
  });

  it('rallies teammates in range that are in play and not engaged', () => {
    const d = new BotDirector(8);
    const from = new Bot(0, 1, { director: d });
    const mate = new Bot(1, 1, { director: d });
    const far = new Bot(2, 1, { director: d });
    const foe = new Bot(3, 1, { director: d });
    const out = new Bot(4, 1, { director: d });
    for (const bot of [from, mate, far, foe]) bot.alive = true;
    for (const bot of [from, mate, far, out]) bot.team = 0;
    foe.team = 1;
    far.pos.x = BOT_TUNE.rallyRadius + 1;
    d.rally(from, BOT_TUNE.rallyRadius, { x: 5, y: 0, z: 5 }, 6);
    expect(mate.mode).toBe(BotMode.INVESTIGATE);
    expect(mate.target).toBe(6);
    expect(mate.lastKnown).toEqual({ x: 5, y: 0, z: 5 });
    for (const bot of [from, far, foe, out]) expect(bot.mode).toBe(BotMode.ROAM);

    // Without teams nobody rallies.
    mate.mode = BotMode.ROAM;
    for (const bot of [from, mate]) bot.team = -1;
    d.rally(from, BOT_TUNE.rallyRadius, { x: 5, y: 0, z: 5 }, 6);
    expect(mate.mode).toBe(BotMode.ROAM);
  });
});

describe('bots: idling', () => {
  it('stands idle out of play or outside the match, and leaves seq and viewTick alone', () => {
    const room = new Arena();
    const bot = room.addBot(0, 0, 0);
    const target = room.add(15, 0, Math.PI / 2);
    room.run(20 * S, () => bot.attacking);
    expect(bot.tokenTarget).toBe(target);
    expect(room.director.tokens[target]).toBe(1);

    const self = room.p(bot.slot);
    const cmd = createCommand();
    cmd.seq = 4242;
    cmd.viewTick = 99;
    bot.think(self, room, cmd);
    expect(cmd.buttons & Btn.ATTACK).toBe(Btn.ATTACK);
    expect([cmd.seq, cmd.viewTick]).toEqual([4242, 99]);

    // Outside the match's warm-up and live phases.
    room.active = false;
    bot.think(self, room, cmd);
    expect(cmd).toEqual({
      seq: 4242,
      moveX: 0,
      moveZ: 0,
      yaw: self.yaw,
      pitch: self.pitch,
      buttons: 0,
      viewTick: 99,
    });
    expect([bot.alive, bot.attacking, bot.tokenTarget]).toEqual([false, false, -1]);
    expect(room.director.tokens[target]).toBe(0);
    const attacks = room.attacks[bot.slot] as number;
    room.run(S);
    const x = self.pos.x;
    const z = self.pos.z;
    room.run(2 * S);
    expect([self.pos.x, self.pos.z]).toEqual([x, z]);
    expect(room.attacks[bot.slot]).toBe(attacks);

    // Back in the match it picks up again; out of play it idles.
    room.active = true;
    room.run(S);
    expect(bot.alive).toBe(true);
    damagePlayer(self, 1000);
    expect(self.alive).toBe(false);
    bot.think(self, room, cmd);
    expect([cmd.moveX, cmd.moveZ, cmd.buttons, cmd.yaw]).toEqual([0, 0, 0, self.yaw]);
    expect([bot.alive, bot.tokenTarget]).toEqual([false, -1]);
  });
});

describe('bots: determinism', () => {
  function brawl(seed: number, seconds: number) {
    const room = new Arena({ walls: YARD, arena: { x: 0, z: 0, radius: 30 }, lethal: true, seed });
    for (const [x, z] of CORNERS) room.addBot(x, z, facing(x, z));
    const h = new Hash();
    room.onCommand = (_slot, c) => {
      h.add(c.moveX);
      h.add(c.moveZ);
      h.add(c.yaw);
      h.add(c.pitch);
      h.add(c.buttons);
    };
    room.run(seconds * S, () => {
      for (let s = 0; s < room.seats; s++) {
        const p = room.player(s);
        if (!p) continue;
        h.add(p.pos.x);
        h.add(p.pos.y);
        h.add(p.pos.z);
        h.add(p.health);
      }
      return false;
    });
    return {
      hash: h.value,
      attacks: Array.from(room.attacks),
      hits: Array.from(room.hits),
      eliminations: Array.from(room.eliminations),
    };
  }

  it('replays a lethal free-for-all bit for bit from the same seed', () => {
    const a = brawl(21, 30);
    const b = brawl(21, 30);
    const c = brawl(22, 30);
    expect(sum(a.attacks)).toBeGreaterThan(0);
    expect(b).toEqual(a);
    expect(c.hash).not.toBe(a.hash);
  });
});

describe('bots: cost', () => {
  it('thinks in a few microseconds', () => {
    const room = new Arena({ walls: YARD, lethal: true, seed: 3 });
    for (let i = 0; i < 8; i++) {
      const x = Math.cos((i / 8) * Math.PI * 2) * 20;
      const z = Math.sin((i / 8) * Math.PI * 2) * 20;
      room.addBot(x, z, facing(x, z));
    }
    room.run(20 * S); // warm up the JIT
    room.timing = true;
    room.run(60 * S);
    const mean = room.thinkUs / room.thinks;
    const plan = room.planUs / room.plans;
    const steer = (room.thinkUs - room.planUs) / (room.thinks - room.plans);
    console.info(
      `8 bots, 60 s: ${room.thinks} thinks of bots in play, mean ${mean.toFixed(2)} µs ` +
        `(planning ${plan.toFixed(2)} µs, steering ${steer.toFixed(2)} µs), ` +
        `worst ${room.maxUs.toFixed(0)} µs; ${sum(room.eliminations)} eliminations`,
    );
    expect(mean).toBeLessThan(50);
    expect(plan).toBeLessThan(100);
  });
});

// ---------------------------------------------------------------------------------------------
// T-0026: V-GAME-037 & V-GAME-038 acceptance checks

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  if (sorted.length === 0) return Number.NaN;
  return (sorted.length & 1) === 1
    ? (sorted[mid] as number)
    : ((sorted[mid - 1] as number) + (sorted[mid] as number)) * 0.5;
}

describe('V-GAME-037: bots obey player rules and weapon hearing radii', () => {
  it('traces every elimination in a 31-bot + 1-player FFA to a physical weapon hit and caps bot speed at 6.4 m/s * mobility', () => {
    const seats = 32; // seat 0: human player, seats 1..31: 31 bots
    const arenaRadius = 52;
    const { world, nav } = level(YARD, 75);
    const rules = createMatchRules();
    rules.warmup = 0;
    rules.protection = 0.25;
    rules.respawnDelay = 1.0;
    rules.ffaScoreLimit = 200;
    rules.timeLimit = 600;

    const match = createMatch({
      mode: 'ffa',
      seed: 2026,
      tick: 0,
      arenas: [{ id: 'yard', x: 0, z: 0, radius: arenaRadius }],
      seats,
      rules,
    });

    const weaponLoadouts = ['m4a1', 'mp5', 'm249', 'm82'] as const;
    const seatTuning = Array.from({ length: seats }, (_, i) =>
      tuningWithWeaponMobility(weaponLoadouts[i % weaponLoadouts.length] ?? 'm4a1', 'primary'),
    );
    const seatMobilities = seatTuning.map(
      (t) => t.weapons.primary.mobility ?? weaponMobility('m4a1'),
    );

    const players: PlayerState[] = [];
    const cmds: Command[] = [];
    const evs: StepEvents[] = [];
    const poses: HitPose[] = [];
    const bots: (Bot | null)[] = [];
    const lastAttacker = new Int32Array(seats).fill(-1);
    const director = new BotDirector(seats, { difficulty: 'normal' });
    const weaponRng = new Rng();
    const hit = createHitscanResult();

    for (let i = 0; i < seats; i++) {
      const tuning = seatTuning[i] ?? T;
      const p = createPlayerState(tuning);
      players.push(p);
      cmds.push(createCommand());
      evs.push(createStepEvents());
      poses.push(createHitPose(i));
      joinMatch(match, i);
      if (i === 0) {
        bots.push(null);
      } else {
        bots.push(
          new Bot(i, 2026, {
            difficulty: 'normal',
            tuning,
            director,
          }),
        );
      }
    }

    const arenaCircle: NavCircle = { x: 0, z: 0, radius: arenaRadius };
    let simTick = 0;

    const view: BotView = {
      get tick() {
        return simTick;
      },
      world,
      nav,
      arena: arenaCircle,
      seats,
      get active() {
        return match.phase === 'warmup' || match.phase === 'live';
      },
      player(slot: number) {
        return players[slot] ?? null;
      },
      team() {
        return -1;
      },
      attacker(slot: number) {
        return lastAttacker[slot] ?? -1;
      },
    };

    // Spawn all 32 seats via initial stepMatch
    stepMatch(match, 0, world, players, evs, T);
    clearMatchEvents(match);

    interface PhysicalHitLog {
      readonly tick: number;
      readonly attacker: number;
      readonly target: number;
      readonly weapon: number;
      readonly damage: number;
      readonly lethal: boolean;
    }

    const hitLog: PhysicalHitLog[] = [];
    let eliminationEvents = 0;
    let maxRatioToCap = 0;
    let speedViolations = 0;

    const totalTicks = 25 * S; // 25 s with 32 active combatants produces dozens of eliminations
    for (let step = 1; step <= totalTicks; step++) {
      simTick = step;
      for (let i = 0; i < seats; i++) {
        const p = players[i] as PlayerState;
        const pose = poses[i] as HitPose;
        pose.alive = p.alive;
        pose.team = -1;
        pose.x = p.pos.x;
        pose.y = p.pos.y;
        pose.z = p.pos.z;
        pose.eye = p.eye;
        pose.yaw = p.yaw;
      }

      for (let i = 0; i < seats; i++) {
        const p = players[i] as PlayerState;
        const cmd = cmds[i] as Command;
        cmd.moveX = 0;
        cmd.moveZ = 0;
        cmd.yaw = p.yaw;
        cmd.pitch = p.pitch;
        cmd.buttons = 0;
        const bot = bots[i];
        if (bot) {
          bot.think(p, view, cmd);
        } else {
          // Seat 0: human player strafing in a circle
          cmd.moveX = 0.6;
          cmd.moveZ = 0.6;
          cmd.yaw = (step * 0.03) % (Math.PI * 2);
        }
        cmd.seq = step;
        cmd.viewTick = step - 1;
      }

      for (let i = 0; i < seats; i++) {
        const p = players[i] as PlayerState;
        const cmd = cmds[i] as Command;
        const ev = evs[i] as StepEvents;
        const tuning = seatTuning[i] ?? T;
        stepPlayer(world, p, cmd, tuning, ev);
        weaponRng.seed(2026, i, cmd.seq);
        stepWeapon(p, cmd, tuning, weaponRng, ev);

        if (i >= 1 && p.alive) {
          const slotMob =
            p.weapon.slot === Slot.SIDEARM
              ? (tuning.weapons.sidearm.mobility ?? 1)
              : (seatMobilities[i] ?? 1);
          const cap = 6.4 * slotMob;
          if (p.speed > cap + 1e-6) speedViolations++;
          maxRatioToCap = Math.max(maxRatioToCap, p.speed / cap);
        }
      }

      const tickLethalHits = new Map<number, PhysicalHitLog>();
      for (let i = 0; i < seats; i++) {
        const ev = evs[i] as StepEvents;
        const tuning = seatTuning[i] ?? T;
        for (let k = 0; k < ev.attackCount; k++) {
          const a = ev.attacks[k] as AttackEvent;
          const kind = resolveAttack(world, a, tuning.weapons, poses, i, -1, hit);
          if (kind !== HitscanKind.PLAYER || hit.target < 0) continue;
          const targetSlot = hit.target;
          const dealt = matchDamage(match, players, targetSlot, i, hit.damage, a.weapon, hit.head);
          if (dealt > 0) {
            lastAttacker[targetSlot] = i;
            const targetPlayer = players[targetSlot] as PlayerState;
            const entry: PhysicalHitLog = {
              tick: step,
              attacker: i,
              target: targetSlot,
              weapon: a.weapon,
              damage: dealt,
              lethal: !targetPlayer.alive,
            };
            hitLog.push(entry);
            if (entry.lethal) {
              tickLethalHits.set(targetSlot, entry);
            }
          }
        }
      }

      stepMatch(match, step, world, players, evs, T);

      for (let eIdx = 0; eIdx < match.eventCount; eIdx++) {
        const ev = match.events[eIdx];
        if (!ev) continue;
        if (ev.type === MatchEventType.RESPAWN && ev.target >= 1) {
          lastAttacker[ev.target] = -1;
          bots[ev.target]?.reset();
        }
        if (ev.type === MatchEventType.ELIMINATION) {
          eliminationEvents++;
          expect(ev.cause).toBe(EliminationCause.ATTACK);
          const logged = tickLethalHits.get(ev.target);
          expect(logged).toBeDefined();
          expect(logged?.attacker).toBe(ev.actor);
          expect(logged?.weapon).toBe(ev.weapon);
        }
      }
      clearMatchEvents(match);
    }

    const scoreboardKills = match.seats.reduce((acc, s) => acc + s.eliminations, 0);
    expect(speedViolations).toBe(0);
    expect(eliminationEvents).toBeGreaterThan(15);
    expect(scoreboardKills).toBe(eliminationEvents);
    expect(hitLog.filter((h) => h.lethal)).toHaveLength(eliminationEvents);
    expect(maxRatioToCap).toBeGreaterThan(0.65);
    expect(maxRatioToCap).toBeLessThanOrEqual(1 + 1e-7);
  });

  it('enforces 45 m unsuppressed firearm hearing and 15 m quiet/melee hearing', () => {
    expect(BOT_HEAR_UNSUPPRESSED_METERS).toBe(45);
    expect(BOT_HEAR_QUIET_METERS).toBe(15);

    const probe = createPlayerState(T);
    expect(attackHearingRadius(probe, T, BOT_TUNE, false)).toBe(45);
    expect(attackHearingRadius(probe, T, BOT_TUNE, true)).toBe(15);
    probe.weapon.slot = 2; // melee / hammer slot
    expect(attackHearingRadius(probe, T, BOT_TUNE, false)).toBe(15);

    function runHearProbe(distanceMeters: number, quiet: boolean): boolean {
      const room = new Arena({ arena: { x: 0, z: 0, radius: 80 } });
      const bot = room.addBot(0, 0, 0); // facing -z
      const shooter = room.add(0, distanceMeters, Math.PI); // behind the bot (+z)
      if (quiet) {
        (room as BotView).isQuietAttack = (slot: number) => slot === shooter;
      }
      room.onCommand = (slot, cmd) => {
        if (slot !== shooter) return;
        cmd.yaw = Math.PI;
        cmd.pitch = 0.8;
        cmd.buttons = room.tick <= 6 ? Btn.ATTACK : 0;
      };
      room.run(12, () => bot.target === shooter);
      return bot.target === shooter && bot.mode === BotMode.INVESTIGATE;
    }

    // Unsuppressed rifle: 44 m alerts, 46 m does not
    expect(runHearProbe(44, false)).toBe(true);
    expect(runHearProbe(46, false)).toBe(false);

    // Quiet / suppressed / hammer strike: 14 m alerts, 16 m does not
    expect(runHearProbe(14, true)).toBe(true);
    expect(runHearProbe(16, true)).toBe(false);
  });
});

describe('V-GAME-038: Normal, Hard and Brutal difficulty presets', () => {
  it('defines exact preset health (100/115/130), token caps (2/3/4) and player regen (4/5.5/7 s at 25/16/10 hp/s)', () => {
    expect(BOT_DIFFICULTIES).toEqual(['normal', 'hard', 'brutal']);
    expect(isBotDifficulty('normal')).toBe(true);
    expect(isBotDifficulty('hard')).toBe(true);
    expect(isBotDifficulty('brutal')).toBe(true);
    expect(isBotDifficulty('easy')).toBe(false);

    expect(DIFFICULTY_PRESETS.normal).toEqual({
      difficulty: 'normal',
      botHealth: 100,
      reactionTime: 0.45,
      maxSimultaneousAttackers: 2,
      playerRegenDelay: 4,
      playerRegenRate: 25,
    });
    expect(DIFFICULTY_PRESETS.hard).toEqual({
      difficulty: 'hard',
      botHealth: 115,
      reactionTime: 0.38,
      maxSimultaneousAttackers: 3,
      playerRegenDelay: 5.5,
      playerRegenRate: 16,
    });
    expect(DIFFICULTY_PRESETS.brutal).toEqual({
      difficulty: 'brutal',
      botHealth: 130,
      reactionTime: 0.3,
      maxSimultaneousAttackers: 4,
      playerRegenDelay: 7,
      playerRegenRate: 10,
    });

    const { world } = level([]);
    const idle = createCommand();
    const ev = createStepEvents();

    for (const diff of BOT_DIFFICULTIES) {
      const preset = botDifficultyPreset(diff);
      const botPlayer = createPlayerState(T);
      applyBotDifficultyToPlayer(botPlayer, diff);
      expect(botPlayer.maxHealth).toBe(preset.botHealth);
      expect(botPlayer.health).toBe(preset.botHealth);

      // Verify player regeneration delay and rate through stepPlayer
      const playerTuning = createPlayerTuningForDifficulty(diff);
      const human = createPlayerState(playerTuning);
      resetPlayer(human, 0, 0, 0, 0, playerTuning);
      damagePlayer(human, 50);
      expect(human.health).toBe(50);

      const preDelayTicks = Math.floor((preset.playerRegenDelay - 0.1) * S);
      for (let t = 0; t < preDelayTicks; t++) {
        stepPlayer(world, human, idle, playerTuning, ev);
      }
      expect(human.health).toBe(50);

      // Advance past regenDelay by 1.0 s total
      const remainingToPlusOneSec = Math.round((preset.playerRegenDelay + 1) * S) - preDelayTicks;
      for (let t = 0; t < remainingToPlusOneSec; t++) {
        stepPlayer(world, human, idle, playerTuning, ev);
      }
      expect(human.health).toBeCloseTo(50 + preset.playerRegenRate, 0);
    }
  });

  it('samples 1,000 bot reactions per preset and finds medians within 0.02 s of 0.45, 0.38 and 0.30 s', () => {
    const { world } = level([]);
    const self = createPlayerState(T);
    const foe = createPlayerState(T);
    const cmd = createCommand();

    function samplePresetMedians(difficulty: BotDifficulty, count: number): number {
      const tune = createBotTuneForDifficulty(difficulty);
      const samples: number[] = [];
      let foeVisible = false;
      let tick = 0;

      const view: BotView = {
        get tick() {
          return tick;
        },
        world,
        nav: null,
        arena: null,
        seats: 2,
        active: true,
        player(slot: number) {
          if (slot === 0) return self;
          if (slot === 1 && foeVisible) return foe;
          return null;
        },
        team() {
          return -1;
        },
      };

      for (let i = 0; i < count; i++) {
        resetPlayer(self, 0, 0, 0, 0, T);
        const bot = new Bot(0, 10_000 + i, { tune });
        foeVisible = false;
        tick = 0;

        // Roam unalerted for 0..19 ticks before the opponent appears in view
        const roamLeadTicks = i % 20;
        for (let r = 0; r < roamLeadTicks; r++) {
          tick++;
          bot.think(self, view, cmd);
          self.yaw = cmd.yaw;
        }

        // Place opponent 14 m directly in front of the bot's current facing
        const appearTick = tick + 1;
        resetPlayer(
          foe,
          self.pos.x - Math.sin(self.yaw) * 14,
          0,
          self.pos.z - Math.cos(self.yaw) * 14,
          0,
          T,
        );
        foeVisible = true;

        let engagedTick = -1;
        for (let step = 0; step < 90; step++) {
          tick++;
          bot.think(self, view, cmd);
          self.yaw = cmd.yaw;
          if (bot.mode === BotMode.ENGAGE) {
            engagedTick = tick;
            break;
          }
        }
        expect(engagedTick).toBeGreaterThanOrEqual(appearTick);
        samples.push((engagedTick - appearTick) * TICK_DT);
      }

      return median(samples);
    }

    const normalMedian = samplePresetMedians('normal', 1000);
    const hardMedian = samplePresetMedians('hard', 1000);
    const brutalMedian = samplePresetMedians('brutal', 1000);

    console.info(
      `1,000-sample reaction medians: normal=${normalMedian.toFixed(4)}s, ` +
        `hard=${hardMedian.toFixed(4)}s, brutal=${brutalMedian.toFixed(4)}s`,
    );

    expect(Math.abs(normalMedian - 0.45)).toBeLessThanOrEqual(0.02);
    expect(Math.abs(hardMedian - 0.38)).toBeLessThanOrEqual(0.02);
    expect(Math.abs(brutalMedian - 0.3)).toBeLessThanOrEqual(0.02);
  });

  it('never allows more than 4 bots to hold firing tokens against the same player in any tick of a 10-minute Brutal soak', () => {
    const botCount = 8; // > BOT_TUNE.crowd (5), exercising crowd conditions throughout
    const seats = botCount + 1;
    const room = new Arena({
      arena: { x: 0, z: 0, radius: 36 },
      seats,
      seed: 909,
      lethal: false,
    });
    const brutalDirector = new BotDirector(seats, { difficulty: 'brutal' });

    // Seat 0: lone player in the middle; seats 1..8: 8 Brutal bots on team 1 targeting seat 0
    const playerSlot = room.add(0, 0, 0, 0);
    const brutalBots: Bot[] = [];
    for (let i = 0; i < botCount; i++) {
      const angle = (i / botCount) * Math.PI * 2;
      const bx = Math.cos(angle) * 16;
      const bz = Math.sin(angle) * 16;
      const bot = room.addBot(bx, bz, facing(bx, bz, 0, 0), 1, {
        difficulty: 'brutal',
        director: brutalDirector,
        every: 3, // standard 20 Hz planning cadence for fast 10-min soak while director runs every request
      });
      applyBotDifficultyToPlayer(room.p(bot.slot), 'brutal');
      brutalBots.push(bot);
    }

    // Keep bots supplied with ammo across 10 minutes so firing token contention stays saturated
    let maxTokensObserved = 0;
    let maxAttackingObserved = 0;
    let tokenCountMismatches = 0;
    let tokenCapViolations = 0;
    const soakTicks = 10 * 60 * S; // 36,000 ticks (10 minutes at 60 Hz)

    for (let t = 0; t < soakTicks; t++) {
      room.step();

      const recordedTokens = brutalDirector.tokens[playerSlot] as number;
      let heldCount = 0;
      let attackingCount = 0;
      for (let i = 0; i < brutalBots.length; i++) {
        const b = brutalBots[i] as Bot;
        const bp = room.p(b.slot);
        if (bp.weapon.primaryReserve < 60) {
          bp.weapon.primaryReserve = 150;
        }
        if (b.tokenTarget === playerSlot) heldCount++;
        if (b.attacking && b.target === playerSlot) attackingCount++;
      }

      if (recordedTokens !== heldCount) tokenCountMismatches++;
      if (heldCount > 4 || attackingCount > 4) tokenCapViolations++;
      if (heldCount > maxTokensObserved) maxTokensObserved = heldCount;
      if (attackingCount > maxAttackingObserved) maxAttackingObserved = attackingCount;
    }

    console.info(
      `10-min Brutal soak (${soakTicks} ticks, ${botCount} bots vs 1 player): ` +
        `peak simultaneous tokens=${maxTokensObserved}/4, peak simultaneous attackers=${maxAttackingObserved}/4, ` +
        `total attacks=${sum(room.attacks)}`,
    );

    expect(tokenCountMismatches).toBe(0);
    expect(tokenCapViolations).toBe(0);
    expect(maxTokensObserved).toBe(4);
    expect(maxAttackingObserved).toBeLessThanOrEqual(4);
    expect(sum(room.attacks)).toBeGreaterThan(500);
  });
});
