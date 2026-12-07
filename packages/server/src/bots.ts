/**
 * Server bots: they fill a room's empty seats up to a target, and play through the shared bot
 * brain (`Bot` in @folktown/sim/saltline). That brain writes the same commands a person's client
 * sends, so bots move and attack through `stepPlayer` and `stepWeapon` like everyone else.
 *
 * - `fillBots(room, target)` is the room's `RoomFactoryDeps.fillBots`. It adds bots until people
 *   plus bots reach `target`, or removes bots while there are more, in the order the room picks
 *   (`Room.botToEvict`: the newest, in tdm from the bigger team, as when a person joins a full
 *   room). A room calls it when people join or leave, with `botFill`, or 0 when nobody is left.
 * - One `RoomBots` per room is the brain of every bot seat in it. It shares one `BotDirector`,
 *   which limits how many bots attack one target at once.
 * - Each bot plans every `BOT_TUNE.thinkEvery` ticks (3), on the phase with the fewest bots, so a
 *   room's planning is spread over ticks. Between plans it steers with the last plan.
 * - A bot is deterministic: its seed comes from the room seed and how many bots the room's brain
 *   has made.
 */

import { nameKey } from '@folktown/shared/net';
import {
  BOT_TUNE,
  Bot,
  BotDirector,
  type BotView,
  type BotWorld,
  type Command,
  type MoveTuning,
  type Nav,
  type NavCircle,
  navFor,
  type PlayerState,
  type World,
} from '@folktown/sim/saltline';
import type { BotBrain, Room, RoomView } from './room.ts';

/**
 * Bot names: stand-in residence-hall names (`kind === "dorm"`, `<= 16` chars) from `data/names.json`.
 * A room's first bot takes `BOT_NAMES[seed % 16]`.
 */
export const BOT_NAMES: readonly string[] = Object.freeze([
  'Carry Quad South',
  'Carry Quad East',
  'Carry Quad West',
  'Airhart Hall',
  'Harris Hall',
  'Hawk Hall',
  'Hill Hall',
  'McCutch Hall',
  'Owens Hall',
  'Shrieve Hall',
  'Tarkton Hall',
  'Wily Hall',
  'Windham Halls',
  'Fuller House',
  'Shelley Hall',
  'Dewey Hall',
]);

/** Spreads a count over u32 seeds (the golden ratio, as in rng.ts's mixing). */
const SEED_STEP = 0x9e3779b1;

const rooms = new WeakMap<Room, RoomBots>();

/** The room's bot brain, made on first use. */
export function botsOf(room: Room): RoomBots {
  let bots = rooms.get(room);
  if (bots === undefined) {
    bots = new RoomBots(room);
    rooms.set(room, bots);
  }
  return bots;
}

/**
 * Adds or removes bots until people plus bots reach `target` (0..capacity), or the room is full.
 * Never call it from a brain's `think`.
 */
export function fillBots(room: Room, target: number): void {
  botsOf(room).fill(target);
}

/** What one bot reads, mapped from the room. One object serves every bot of a room. */
class RoomBotView implements BotView {
  tick = 0;
  world: BotWorld;
  nav: Nav | null = null;
  arena: NavCircle | null = null;
  seats: number;
  active = false;
  private room: RoomView;
  /** The room tuning's movement: `nav` is bridged for its standing capsule. */
  private readonly move: Readonly<MoveTuning>;
  /** The world `nav` belongs to. */
  private navWorld: World | null = null;

  constructor(room: RoomView, move: Readonly<MoveTuning>) {
    this.room = room;
    this.move = move;
    this.world = room.world;
    this.seats = room.capacity;
  }

  /** Reads the tick's values from `room`; cheap enough to run before every bot's think. */
  bind(room: RoomView): this {
    this.room = room;
    this.tick = room.tick;
    this.world = room.world;
    this.seats = room.capacity;
    if (room.world !== this.navWorld) {
      this.navWorld = room.world;
      this.nav = navFor(room.world, this.move);
    }
    this.arena = room.arena;
    this.active = room.phase === 'warmup' || room.phase === 'live';
    return this;
  }

  player(slot: number): Readonly<PlayerState> | null {
    return this.room.player(slot);
  }

  team(slot: number): number {
    const team = this.room.team(slot);
    return team === null ? -1 : team;
  }

  attacker(slot: number): number {
    return this.room.lastAttacker(slot);
  }
}

/** The brain of every bot seat in one room. */
export class RoomBots implements BotBrain {
  readonly room: Room;
  readonly director: BotDirector;
  /** Each seat's bot, or null. */
  readonly bots: (Bot | null)[];
  /** Bots made so far: seeds and names come from it. */
  adds = 0;
  private readonly view: RoomBotView;

  constructor(room: Room) {
    this.room = room;
    this.director = new BotDirector(room.capacity);
    this.bots = Array.from({ length: room.capacity }, () => null);
    this.view = new RoomBotView(room, room.tuning.move);
  }

  think(view: RoomView, slot: number, out: Command): void {
    const self = view.player(slot);
    if (self === null) return;
    // A seat someone gave this brain without `fill` gets a bot here (its seed from the count).
    const bot = this.bots[slot] ?? this.create(slot);
    bot.think(self, this.view.bind(view), out);
  }

  reset(_view: RoomView, slot: number): void {
    this.bots[slot]?.reset();
  }

  /** Bots of this brain in the room. */
  count(): number {
    let n = 0;
    for (let i = 0; i < this.bots.length; i++) if (this.bots[i]) n++;
    return n;
  }

  /** See `fillBots`. */
  fill(target: number): void {
    const room = this.room;
    this.reconcile();
    const want = Math.max(0, Math.min(room.capacity, Math.floor(target) || 0));
    const humans = room.humanCount();
    let total = humans + room.botCount();
    while (total > want) {
      // The room's pick, so removal and a person's join into a full room agree.
      const slot = room.botToEvict();
      if (slot < 0) break;
      room.removeBot(slot);
      this.drop(slot);
      total--;
    }
    while (total < want) {
      const slot = room.addBot(this.nextName(), this);
      if (slot < 0) break;
      this.drop(slot);
      this.create(slot);
      total++;
    }
    if (room.mode === 'tdm') {
      while (this.teamImbalance() > 1) {
        const slot = room.botToEvict();
        if (slot < 0) break;
        const oldTeam = room.team(slot);
        const name = room.name(slot) ?? this.nextName();
        room.removeBot(slot);
        this.drop(slot);
        const next = room.addBot(name, this);
        if (next < 0) break;
        this.drop(next);
        this.create(next);
        if (room.team(next) === oldTeam) break;
      }
    }
  }

  /** Absolute seat-count difference `|team0 - team1|` across occupied TDM seats. */
  private teamImbalance(): number {
    let a = 0;
    let b = 0;
    for (let i = 0; i < this.room.capacity; i++) {
      const t = this.room.team(i);
      if (t === 0) a++;
      else if (t === 1) b++;
    }
    return Math.abs(a - b);
  }

  /** Forgets bots whose seats the room emptied or gave to a person (a join into a full room). */
  reconcile(): void {
    for (let i = 0; i < this.bots.length; i++) {
      if (this.bots[i] && !this.room.isBot(i)) this.drop(i);
    }
  }

  private create(slot: number): Bot {
    this.adds++;
    const every = Math.max(1, Math.floor(BOT_TUNE.thinkEvery));
    const bot = new Bot(slot, (this.room.seed ^ Math.imul(this.adds, SEED_STEP)) >>> 0, {
      director: this.director,
      tuning: this.room.tuning,
      every,
      phase: this.quietPhase(every),
    });
    this.bots[slot] = bot;
    return bot;
  }

  private drop(slot: number): void {
    const bot = this.bots[slot];
    if (!bot) return;
    bot.dispose();
    this.bots[slot] = null;
  }

  /** The planning phase fewest bots use, so plans spread over the ticks. */
  private quietPhase(every: number): number {
    let best = 0;
    let bestCount = Number.POSITIVE_INFINITY;
    for (let phase = 0; phase < every; phase++) {
      let n = 0;
      for (let i = 0; i < this.bots.length; i++) {
        const bot = this.bots[i];
        if (bot && bot.phase === phase) n++;
      }
      if (n < bestCount) {
        best = phase;
        bestCount = n;
      }
    }
    return best;
  }

  /** The first bot name nobody in the room uses, from the room's own starting point. */
  private nextName(): string {
    const room = this.room;
    const n = BOT_NAMES.length;
    const start = (room.seed >>> 0) % n;
    for (let k = 0; k < n; k++) {
      const name = BOT_NAMES[(start + k) % n] as string;
      if (!this.nameTaken(name)) return name;
    }
    // Every name is taken: the room dedupes this one.
    return BOT_NAMES[(start + this.adds) % n] as string;
  }

  /** True when a seat's name collides with `name` as the room dedupes names (`nameKey`). */
  private nameTaken(name: string): boolean {
    const key = nameKey(name);
    for (let i = 0; i < this.room.capacity; i++) {
      const other = this.room.name(i);
      if (other !== null && nameKey(other) === key) return true;
    }
    return false;
  }
}
