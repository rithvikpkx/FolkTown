/**
 * The local player on the shared rules core (`@folktown/sim`).
 *
 * - `installSharedCore(G)`: single-player `?core=shared`. Movement steps at 60 Hz with the sim's
 *   `stepPlayer` and is interpolated to the frame. Weapons, health and death stay single-player.
 * - `createLocalPlayer(G, { client })`: online. Input becomes quantised commands, which NetClient
 *   predicts and sends. The predicted state is written into the game's player object.
 *
 * Both run as `G.netMove(dt, A) → fx`, which audio.js `xE` calls in place of its own movement
 * (its `// net:` hunks). The camera, bob, footsteps and HUD keep reading the player object `A`.
 * The camera keeps the raw mouse angle; commands (and so movement and attacks) use the quantised
 * one.
 */

import { NO_SLOT, quantizeCommand } from '@folktown/shared/net';
import {
  Btn,
  createCommand,
  createMoveEvents,
  createPlayerState,
  DEFAULT_TUNING,
  resetPlayer,
  spawnYaw,
  stepPlayer,
  swapButton,
  TICK_DT,
} from '@folktown/sim/saltline';
import { Kn } from '../game/common.js';

/** A press not yet sent in a command is dropped after this long (a stalled link), ms. */
const LATCH_MS = 250;
/** Distance of the damage source shown for a hit (only its direction is known), m. */
const DAMAGE_FROM_M = 10;
/**
 * Online, the view's recoil constants (audio.js `Nt`, reached as `A.viewTuning`) follow these
 * room tuning weapon fields: the view then keeps exactly the predicted kick and springs back at the
 * predicted spring's rates.
 */
const VIEW_RECOIL = Object.freeze([
  ['recoilKeep', 'recoilKeep'],
  ['recoilHold', 'springHold'],
  ['recoilRecover', 'springRecover'],
  ['recoilApply', 'springApply'],
]);

const copy = (dst, src) => {
  dst.x = src.x;
  dst.y = src.y;
  dst.z = src.z;
  return dst;
};
const same = (a, b) => a.x === b.x && a.y === b.y && a.z === b.z;

/**
 * What one `netMove` call did, for audio.js. Reused between calls.
 * @typedef {{ landed: number, jumped: boolean, rescued: boolean, damage: number,
 *   from: { x: number, y: number, z: number } | null, health: boolean, died: boolean,
 *   surface: string }} MoveFx
 */
function createFx() {
  return {
    /** Landing impact speed, m/s (0: no landing). */
    landed: 0,
    jumped: false,
    /** Fell into the sea and was put back: turn the view. */
    rescued: false,
    /** Damage to show, hp. */
    damage: 0,
    /** Where it came from (null: a fall or the sea). */
    from: null,
    /** True online: health is the server's (audio.js shows `damage` but doesn't apply it). */
    health: false,
    /** Online: the player left play this frame. */
    died: false,
    /** Ground surface under the player, for footstep sounds. */
    surface: '',
  };
}

function clearFx(fx) {
  fx.landed = 0;
  fx.jumped = false;
  fx.rescued = false;
  fx.damage = 0;
  fx.from = null;
  fx.died = false;
  fx.surface = '';
}

/**
 * Builds commands from the game's input object (audio.js `gE`). Presses are latched once per
 * frame, so a tap that starts and ends between two ticks still reaches a command.
 *
 * @param {{ input: object }} G
 * @param {{ yaw: number, pitch: number, enabled?: boolean }} A the player object
 */
export function createSampler(G, A) {
  let latched = 0;
  let latchedAt = 0;
  let swapHeld = 0;
  return {
    /**
     * Once per frame, before that frame's commands. `ws`: the predicted weapon state, which
     * turns the swap key into the slot button to press (null: swap is ignored).
     */
    latch(ws, nowMs = 0) {
      const input = G.input;
      if (latched && nowMs - latchedAt > LATCH_MS) latched = 0;
      let b = 0;
      if (input.pressed('jump')) b |= Btn.JUMP;
      if (input.pressed('fire')) b |= Btn.ATTACK;
      if (input.pressed('reload')) b |= Btn.RELOAD;
      if (input.pressed('weapon1')) b |= Btn.SLOT1;
      if (input.pressed('weapon2')) b |= Btn.SLOT2;
      if (ws && input.pressed('swap')) {
        swapHeld = swapButton(ws);
        b |= swapHeld;
      } else if (!input.down('swap')) swapHeld = 0;
      if (b) {
        if (!latched) latchedAt = nowMs;
        latched |= b;
      }
    },
    /** Fills one command: movement, the view angles, held buttons and latched presses. */
    fill(cmd) {
      const input = G.input;
      const live = A.enabled !== false;
      cmd.moveX = live ? input.move.x : 0;
      cmd.moveZ = live ? input.move.y : 0;
      cmd.yaw = A.yaw;
      cmd.pitch = A.pitch;
      let b = 0;
      if (live) {
        if (input.down('jump')) b |= Btn.JUMP;
        if (input.crouch) b |= Btn.CROUCH;
        if (input.sprint) b |= Btn.SPRINT;
        if (input.ads) b |= Btn.ADS;
        if (input.fire) b |= Btn.ATTACK;
        if (input.down('reload')) b |= Btn.RELOAD;
        if (input.down('weapon1')) b |= Btn.SLOT1;
        if (input.down('weapon2')) b |= Btn.SLOT2;
        b |= swapHeld | latched;
      }
      latched = 0;
      cmd.buttons = b;
      return cmd;
    },
  };
}

/**
 * The single-player physics (`G.physics`, mats.js) as a sim `MoveWorld`, for `?core=shared`.
 * `headroom` is audio.js `F()` (2545–2562). `surface` holds the last surface stood on.
 *
 * @param {{ physics: object }} G
 * @param {{ level?: { seaY: number, quayX: number } }} [options]
 */
export function liveWorld(G, { level = Kn } = {}) {
  const w = {
    surface: '',
    get bounds() {
      return G.physics?.bounds ?? null;
    },
    get seaY() {
      return level.seaY;
    },
    get quayX() {
      return level.quayX;
    },
    moveCapsule(pos, vel, dt, radius, height, stepUp, out) {
      const r = G.physics.moveCapsule(pos, vel, dt, radius, height, stepUp) || {};
      out.onGround = !!r.onGround;
      out.hitWall = !!r.hitWall;
      out.hitCeil = !!r.hitCeil;
      out.surface = r.surface || '';
      if (out.surface) w.surface = out.surface;
      return out;
    },
    headroom(pos, radius, crouchHeight, standHeight) {
      const boxes = G.physics?.boxes;
      if (!boxes) return true;
      const r = radius * 0.9;
      const lo = pos.y + crouchHeight - 0.05;
      const hi = pos.y + standHeight;
      for (let i = 0; i < boxes.length; i++) {
        const b = boxes[i];
        if (
          !b.bulletOnly &&
          !(
            pos.x + r < b.min.x ||
            pos.x - r > b.max.x ||
            pos.z + r < b.min.z ||
            pos.z - r > b.max.z
          ) &&
          b.min.y < hi &&
          b.max.y > lo
        ) {
          return false;
        }
      }
      return true;
    },
  };
  return w;
}

/**
 * Wraps a sim `World` (the collision bake) so it also records the last surface stood on.
 * @param {object} world a `MoveWorld`
 */
export function surfaceWorld(world) {
  const w = {
    surface: '',
    world,
    get bounds() {
      return world.bounds;
    },
    get seaY() {
      return world.seaY;
    },
    get quayX() {
      return world.quayX;
    },
    /** The bake's level (nav, spawns, arenas), or null. */
    get level() {
      return world.level ?? null;
    },
    moveCapsule(pos, vel, dt, radius, height, stepUp, out) {
      const r = world.moveCapsule(pos, vel, dt, radius, height, stepUp, out);
      if (r.surface) w.surface = r.surface;
      return r;
    },
    headroom(pos, radius, crouchHeight, standHeight) {
      return world.headroom(pos, radius, crouchHeight, standHeight);
    },
  };
  return w;
}

/**
 * `?core=shared`: single-player movement on the shared core. Installs `G.netMove`.
 *
 * @param {object} G the game (`window.__G`), after the level and the player exist
 * @param {{ tuning?: object, world?: object, level?: object, now?: () => number }} [options]
 * @returns {{ move(dt: number): MoveFx, state: object, dispose(): void }}
 */
export function installSharedCore(
  G,
  { tuning = DEFAULT_TUNING, world = null, level = Kn, now = () => performance.now() } = {},
) {
  const A = G.player;
  const w = world ?? liveWorld(G, { level });
  const state = createPlayerState(tuning);
  const ev = createMoveEvents();
  const cmd = createCommand();
  const sampler = createSampler(G, A);
  const fx = createFx();
  const prev = { x: 0, y: 0, z: 0 };
  const written = { x: Number.NaN, y: 0, z: 0 };
  const writtenVel = { x: 0, y: 0, z: 0 };
  let acc = 0;
  let seq = 0;

  const resync = () => {
    resetPlayer(state, A.pos.x, A.pos.y, A.pos.z, A.yaw, tuning);
    copy(prev, state.pos);
    copy(written, state.pos);
    copy(writtenVel, state.vel);
    acc = 0;
  };
  const reset = A.reset;
  A.reset = function sharedReset(...args) {
    const r = reset.apply(this, args);
    resync();
    return r;
  };
  resync();

  const move = (dt) => {
    clearFx(fx);
    fx.health = false;
    if (!same(A.pos, written)) {
      // Moved from outside (a teleport or a viewpoint): carry on from there.
      copy(state.pos, A.pos);
      copy(state.lastSafe, A.pos);
      copy(prev, A.pos);
      acc = 0;
    }
    if (!same(A.vel, writtenVel)) copy(state.vel, A.vel);
    sampler.latch(null, now());
    acc += Math.min(Math.max(dt, 0), 0.25);
    while (acc >= TICK_DT) {
      acc -= TICK_DT;
      copy(prev, state.pos);
      state.health = A.health;
      state.maxHealth = A.maxHealth;
      state.alive = A.alive;
      state.invulnerable = A.invulnerable;
      state.weapon.ads = A.ads;
      sampler.fill(cmd);
      seq = (seq + 1) >>> 0;
      cmd.seq = seq;
      quantizeCommand(cmd);
      stepPlayer(w, state, cmd, tuning, ev);
      if (ev.landed) fx.landed = Math.max(fx.landed, ev.landSpeed || 1e-3);
      if (ev.jumped) fx.jumped = true;
      if (ev.rescued) {
        fx.rescued = true;
        copy(prev, state.pos);
      }
      fx.damage += ev.damaged;
    }
    const k = acc / TICK_DT;
    A.pos.x = prev.x + (state.pos.x - prev.x) * k;
    A.pos.y = prev.y + (state.pos.y - prev.y) * k;
    A.pos.z = prev.z + (state.pos.z - prev.z) * k;
    copy(written, A.pos);
    copy(A.vel, state.vel);
    copy(writtenVel, state.vel);
    A.onGround = state.onGround;
    A.crouching = state.crouching;
    A.sprinting = state.sprinting;
    A.speed = state.speed;
    fx.surface = w.surface || '';
    return fx;
  };
  G.netMove = move;
  return {
    move,
    state,
    dispose() {
      A.reset = reset;
      if (G.netMove === move) delete G.netMove;
    },
  };
}

/**
 * The arena `id` names (`MatchInfo.arena`) among the bake level's arenas, or null.
 *
 * @param {{ level?: { arenas?: { id: string, x: number, z: number }[] } | null } | null} world
 * @param {string | null | undefined} id
 */
function findArena(world, id) {
  const arenas = world?.level?.arenas;
  if (!arenas || !id) return null;
  return arenas.find((a) => a.id === id) ?? null;
}

/**
 * Online: the local player predicted by NetClient. The caller sets `G.netMove = lp.move` once
 * seated, and routes the client's `predicted` and `damage` events here.
 *
 * Online this module owns the player's `addRecoil` and `damage`: other callers get no-ops.
 * Recoil comes from predicted kicks, damage only from server events. While it runs, the view's
 * recoil spring follows the room tuning (`VIEW_RECOIL`).
 *
 * @param {object} G the game (`window.__G`)
 * @param {{ client: object, world?: { surface: string, level?: object | null } | null,
 *   now?: () => number }} options
 *   `client`: a NetClient; `world`: its collision world wrapped by `surfaceWorld` (footsteps, and
 *   the arenas spawns face)
 */
export function createLocalPlayer(G, { client, world = null, now = () => performance.now() }) {
  const A = G.player;
  const sampler = createSampler(G, A);
  const fx = createFx();
  const reset = A.reset;
  const addRecoil = A.addRecoil;
  const damage = A.damage;
  A.addRecoil = () => {};
  A.damage = () => {};
  const input = client.input;
  client.input = (cmd) => {
    sampler.fill(cmd);
  };
  const view = A.viewTuning ?? null;
  const viewDefaults = view ? VIEW_RECOIL.map(([k]) => view[k]) : [];
  let viewFrom = null;
  /** Points the view's recoil constants at the room tuning (again after a resume brings a new one). */
  const syncView = () => {
    const wt = client.tuning?.weapons;
    if (!view || !wt || wt === viewFrom) return;
    viewFrom = wt;
    for (const [k, t] of VIEW_RECOIL) if (Number.isFinite(wt[t])) view[k] = wt[t];
  };
  syncView();
  const spawn = { pos: { x: 0, y: 0, z: 0 }, yaw: 0 };
  const predictedEvent = { ev: null, state: null, cmd: null };
  let frame = false;
  let pendingDamage = 0;
  let pendingFrom = null;
  let landed = 0;
  let jumped = false;
  let rescued = false;
  let disposed = false;
  let spawned = false;

  const move = (_dt) => {
    clearFx(fx);
    fx.health = true;
    sampler.latch(client.state.weapon, now());
    frame = true;
    client.update(now());
    if (!client.ready) return fx;
    const s = client.state;
    if (!spawned) {
      // A new seat waits for its first spawn: no elimination for that, just the spawn below.
      if (!s.alive) return fx;
      spawned = true;
      A.alive = false;
    }
    if (s.alive && !A.alive) {
      // Back in play: a fresh view at the spawn point, facing the arena centre as the server's
      // spawn does. Own state carries no yaw (commands carry the view's), so the view sets it.
      client.renderPosition(spawn.pos);
      const arena = findArena(world, client.match?.arena);
      spawn.yaw = arena ? spawnYaw(spawn.pos.x, spawn.pos.z, arena) : A.yaw;
      reset.call(A, spawn);
    }
    client.renderPosition(A.pos);
    copy(A.vel, s.vel);
    A.onGround = s.onGround;
    A.crouching = s.crouching;
    A.sprinting = s.sprinting;
    A.speed = s.speed;
    A.maxHealth = client.tuning?.move?.maxHealth ?? A.maxHealth;
    A.health = s.health;
    A.invulnerable = s.invulnerable;
    A.ads = s.weapon.ads;
    if (!s.alive && A.alive) {
      A.alive = false;
      A.health = 0;
      A.sprinting = false;
      fx.died = true;
    }
    fx.landed = landed;
    fx.jumped = jumped;
    fx.rescued = rescued;
    fx.damage = pendingDamage;
    fx.from = pendingFrom;
    landed = 0;
    jumped = false;
    rescued = false;
    pendingDamage = 0;
    pendingFrom = null;
    fx.surface = world?.surface || '';
    return fx;
  };

  return {
    move,
    /** The predicted player state (`weapon`: ammo, slot, phase, ADS). */
    get state() {
      return client.state;
    },
    get tuning() {
      return client.tuning;
    },
    /** NetClient `predicted`: a new tick. Kicks the view once and re-emits `net:predicted`. */
    onPredicted(ev, state, cmd) {
      if (ev.kickPitch || ev.kickYaw) {
        // The kick is the share of the raw kick the view keeps (× the room's recoilKeep). The view's
        // spring keeps the same share (syncView): it keeps the kick and springs the rest.
        const keep = client.tuning?.weapons?.recoilKeep;
        if (keep > 0) {
          syncView();
          addRecoil.call(A, ev.kickPitch / keep, ev.kickYaw / keep);
        }
      }
      if (ev.landed) landed = Math.max(landed, ev.landSpeed || 1e-3);
      if (ev.jumped) jumped = true;
      if (ev.rescued) rescued = true;
      predictedEvent.ev = ev;
      predictedEvent.state = state;
      predictedEvent.cmd = cmd;
      G.events?.emit('net:predicted', predictedEvent);
    },
    /** NetClient `damage`: a server hit on this player. `ev.dir` points at the source. */
    onDamage(ev) {
      if (!(ev.damage > 0)) return;
      pendingDamage += ev.damage;
      pendingFrom =
        ev.actor === NO_SLOT
          ? null
          : {
              x: A.pos.x - Math.sin(ev.dir) * DAMAGE_FROM_M,
              y: A.pos.y + 1.4,
              z: A.pos.z - Math.cos(ev.dir) * DAMAGE_FROM_M,
            };
    },
    /** True once after each frame in which `move` ran (then the client was already updated). */
    consumeFrame() {
      const f = frame;
      frame = false;
      return f;
    },
    /** Forgets feedback nobody showed (frames without a player update). */
    dropPending() {
      pendingDamage = 0;
      pendingFrom = null;
      landed = 0;
      jumped = false;
      rescued = false;
    },
    /**
     * A welcome seated this player afresh (another room after a re-queue): like a new seat, wait
     * for the server's first spawn, then a fresh view there facing the arena.
     */
    newSeat() {
      spawned = false;
      pendingDamage = 0;
      pendingFrom = null;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      A.addRecoil = addRecoil;
      A.damage = damage;
      for (let i = 0; i < viewDefaults.length; i++) view[VIEW_RECOIL[i][0]] = viewDefaults[i];
      client.input = input;
      if (G.netMove === move) delete G.netMove;
    },
  };
}
