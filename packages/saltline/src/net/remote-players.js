/**
 * Remote players: one puppet per seated player, posed every frame from NetClient's interpolated
 * views (`client.remotes[slot]`), with a team tint, a nameplate, attack effects, tracers, footsteps
 * and flinches.
 *
 * Frame cost (15 remote players must fit the M1 budget):
 * - every root is placed every frame, but bones are re-posed every frame only within 25 m, every
 *   2nd frame to 60 m, every 4th beyond and every 8th off screen (slots are staggered);
 * - a nameplate writes its style only when it moves half a pixel or shows or hides;
 * - the line-of-sight test for opponents' nameplates runs for one slot per frame;
 * - the nameplate declutter (`declutterPlates`) sorts and compares at most 15 boxes, each name
 *   measured once, and allocates nothing.
 * `msPerFrame` is the measured cost of `update`, smoothed.
 */
import { EventType, MAX_PLAYERS } from '@folktown/shared/net';
import { DEFAULT_MOVE_TUNING } from '@folktown/sim/saltline';
import { Frustum, Group, Matrix4, Sphere, Vector3 } from 'three';
import { AVATAR_FAR_M, createAvatars } from './avatars.js';

/** Team tints for the armour: team 0 Old Gold, team 1 dark steel. FFA keeps the plain figure. */
export const TEAM_TINTS = [0xcfb991, 0x3a3d44];
const TEAM_CSS = ['#e3cf9f', '#b8c2d0'];
const NEAR2 = 25 * 25;
const MID2 = 60 * 60;
const FAR2 = AVATAR_FAR_M * AVATAR_FAR_M;
const STEP2 = 40 * 40;
const PLATE_TEAM_M = 120;
const PLATE_OTHER_M = 40;
// Nameplate boxes, for the declutter: the plates' face, their height (12 px at line-height 1.2,
// rounded up), a glyph's width when there is no canvas to measure names with, the gap under which
// two plates count as overlapping (it takes in the text shadow) and the wider gap a plate hidden by
// the declutter needs before it shows again; and the weight on a hidden plate's squared distance,
// so it must be about 5 % nearer than the plate that hid it to take its place.
const PLATE_FONT = '600 12px system-ui, sans-serif';
const PLATE_H_PX = 15;
const PLATE_CHAR_PX = 7;
const PLATE_GAP_PX = 3;
const PLATE_RESHOW_PX = 10;
const PLATE_SWAP_D2 = 1.1;
// A remote attack looks like a single-player bot's (enemies.js createBot): the ray's range, the
// tracer's length when it hits nothing, the tracer, the muzzle flash and the light flash.
const ATTACK_RANGE_M = 200;
const MISS_M = 120;
const TRACER = { color: 0xffc070, speed: 300, width: 0.028 };
const MUZZLE_FLASH = { scale: 0.75 };
const LIGHT_FLASH = { color: 0xffb060, intensity: 18, distance: 6, seconds: 0.04 };

/**
 * Nameplate declutter. Two plates whose boxes overlap, or come within PLATE_GAP_PX, read as one
 * word, so of plates that would, only the nearest shows. A plate hidden by the declutter shows
 * again only once it is PLATE_RESHOW_PX clear of every plate shown nearer, so one on the edge
 * doesn't flicker; a hidden plate hides nothing. It takes over from the plate that hid it only once
 * it is clearly nearer (its squared distance counts PLATE_SWAP_D2 times), so two players at about
 * the same range don't swap names each time their distances cross.
 *
 * Sorts `order[0, n)` nearest first, by that weighted distance, and sets those plates' `cut`
 * (true: keep it hidden). With at most 15 plates that is an insertion sort and up to 105 box
 * tests; nothing is allocated.
 *
 * @param {{ x: number, y: number, w: number, h: number, d2: number, cut: boolean }[]} plates  By
 *   slot: the box's bottom centre (px), its size (px), the squared distance to the player and
 *   whether the declutter hid the plate last frame.
 * @param {Uint8Array | number[]} order  `order[0, n)`: the slots whose plates want to show.
 * @param {number} n
 */
export function declutterPlates(plates, order, n) {
  for (let i = 1; i < n; i++) {
    const k = order[i];
    const d2 = sortD2(plates[k]);
    let j = i - 1;
    while (j >= 0 && sortD2(plates[order[j]]) > d2) {
      order[j + 1] = order[j];
      j -= 1;
    }
    order[j + 1] = k;
  }
  for (let i = 0; i < n; i++) {
    const a = plates[order[i]];
    const gap = a.cut ? PLATE_RESHOW_PX : PLATE_GAP_PX;
    let cut = false;
    for (let j = 0; j < i && !cut; j++) {
      const b = plates[order[j]];
      cut =
        !b.cut &&
        Math.abs(a.x - b.x) < (a.w + b.w) / 2 + gap &&
        a.y - a.h < b.y + gap &&
        b.y - b.h < a.y + gap;
    }
    a.cut = cut;
  }
}

/** A plate's squared distance as the declutter sorts it: a plate it hid counts as farther. */
function sortD2(plate) {
  return plate.cut ? plate.d2 * PLATE_SWAP_D2 : plate.d2;
}

/**
 * @param {object} G  The game (`window.__G`): scene, camera, physics, fx, render, events, mats.
 * @param {object} [options]
 * @param {ReturnType<typeof createAvatars>} [options.avatars]  Defaults to a new set.
 * @param {string | null} [options.avatarUrl]  A contract GLB for everyone (`?avatar=`).
 * @param {Document | null} [options.document]  For the nameplates; null draws none.
 */
export function createRemotePlayers(G, options = {}) {
  const doc = options.document === undefined ? globalThis.document : options.document;
  const av = options.avatars ?? createAvatars(G, { url: options.avatarUrl ?? null, onStep });
  const group = new Group();
  group.name = 'remote-players';
  G.scene.add(group);
  const slots = Array.from({ length: MAX_PLAYERS }, () => ({
    p: null,
    gen: -1,
    acc: 0,
    seated: false,
    name: '',
    team: null,
    tint: null,
    plate: null,
    los: false,
    shown: false,
    px: Number.NaN,
    py: Number.NaN,
    // The plate's box this frame, for declutterPlates.
    tag: { x: 0, y: 0, w: 0, h: PLATE_H_PX, d2: 0, cut: false },
    muzzle: new Vector3(),
    pose: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, crouch: false, ads: false, weapon: 0, alive: true },
  }));
  const frustum = new Frustum();
  const viewProj = new Matrix4();
  const sphere = new Sphere(new Vector3(), 1.25);
  const v = new Vector3();
  const eye = new Vector3();
  const dir = new Vector3();
  const end = new Vector3();
  const tags = slots.map((s) => s.tag);
  const order = new Uint8Array(MAX_PLAYERS);
  let move = DEFAULT_MOVE_TUNING;
  let layer = null;
  let platesOn = true;
  let self = -1;
  let myTeam = null;
  let frame = 0;
  let ms = 0;
  let drawn = 0;
  let measure; // undefined until a name is measured; then a canvas context, or null without one

  function onStep(p, speed, crash) {
    const c = G.camera.position;
    const pos = p.root.position;
    if ((pos.x - c.x) ** 2 + (pos.z - c.z) ** 2 > STEP2) return;
    G.events?.emit('enemy:step', { pos, type: 'bot', speed, crash });
  }

  function tintFor(team) {
    return team === 0 || team === 1 ? TEAM_TINTS[team] : null;
  }

  function plateColor(team) {
    return team === 0 || team === 1 ? TEAM_CSS[team] : '#ffffff';
  }

  /** A plate's width for a name, px: measured in the plates' face on a canvas, else estimated. */
  function plateWidth(name) {
    if (measure === undefined) {
      measure = doc?.createElement('canvas').getContext?.('2d') ?? null;
      if (measure) measure.font = PLATE_FONT;
    }
    return measure ? measure.measureText(name).width : name.length * PLATE_CHAR_PX;
  }

  function spawn(s) {
    s.p = av.create({ tint: s.tint });
    s.gen = av.generation;
    s.acc = 0;
    group.add(s.p.root);
  }

  function drop(s) {
    s.p?.dispose();
    s.p = null;
    if (s.plate) {
      s.plate.remove();
      s.plate = null;
    }
    s.shown = false;
  }

  // In #app just before #ui, with no z-index: the plates draw over the 3D view (#view) and under
  // the HUD, the menus and the match panels in #ui and whatever #app gets after it (the NET panel,
  // the status veil and toasts). Without #ui, on the body.
  function plateLayer() {
    if (layer || !doc?.body) return layer;
    layer = doc.createElement('div');
    layer.id = 'net-plates';
    Object.assign(layer.style, {
      position: 'fixed',
      inset: '0',
      pointerEvents: 'none',
      overflow: 'hidden',
    });
    const ui = doc.getElementById?.('ui');
    if (ui?.parentNode) ui.parentNode.insertBefore(layer, ui);
    else doc.body.appendChild(layer);
    return layer;
  }

  function plateFor(s) {
    if (s.plate || !plateLayer()) return s.plate;
    const el = doc.createElement('div');
    Object.assign(el.style, {
      position: 'absolute',
      left: '0',
      top: '0',
      display: 'none',
      font: PLATE_FONT,
      lineHeight: '1.2',
      whiteSpace: 'nowrap',
      textShadow: '0 1px 2px #000, 0 0 3px #000',
      willChange: 'transform',
    });
    el.textContent = s.name;
    el.style.color = plateColor(s.team);
    layer.appendChild(el);
    s.plate = el;
    return el;
  }

  function showPlate(s, on, x = 0, y = 0) {
    const el = on ? plateFor(s) : s.plate;
    if (!el) return;
    if (on !== s.shown) {
      el.style.display = on ? 'block' : 'none';
      s.shown = on;
      s.px = Number.NaN;
    }
    // Written as "not within half a pixel" so the NaN that follows a show or hide always writes.
    if (on && !(Math.abs(x - s.px) <= 0.5 && Math.abs(y - s.py) <= 0.5)) {
      const tx = x.toFixed(1);
      const ty = y.toFixed(1);
      el.style.transform = `translate3d(${tx}px,${ty}px,0) translate(-50%,-100%)`;
      s.px = x;
      s.py = y;
    }
  }

  /** Hide a plate that doesn't want to show this frame, and forget that the declutter hid it. */
  function hidePlate(s) {
    if (s.shown) showPlate(s, false);
    s.tag.cut = false;
  }

  function attack(s, r, n) {
    const p = s.p;
    p.kick(n);
    const fx = G.fx;
    if (!fx) return;
    p.muzzle(s.muzzle);
    const cp = Math.cos(r.pitch);
    dir.set(-Math.sin(r.yaw) * cp, Math.sin(r.pitch), -Math.cos(r.yaw) * cp);
    eye.set(r.x, r.y + (r.crouch ? move.crouchEye : move.standEye), r.z);
    const hit = G.physics?.raycast(eye, dir, ATTACK_RANGE_M);
    end.copy(eye).addScaledVector(dir, hit ? hit.dist : MISS_M);
    fx.tracer?.(s.muzzle, end, TRACER);
    fx.muzzleFlash?.(s.muzzle, dir, MUZZLE_FLASH);
    const L = LIGHT_FLASH;
    G.render?.lightPool?.flash(s.muzzle, L.color, L.intensity, L.distance, L.seconds);
    G.events?.emit('enemy:fire', { pos: s.muzzle, dir, type: 'bot' });
  }

  return {
    group,

    /** Our own slot (welcome.id): never drawn. */
    setSelf(id) {
      self = id;
      if (slots[id]?.p) drop(slots[id]);
      this.setRoster(null);
    },

    /**
     * Names and teams from `welcome.roster` and `roster` messages. Slots no longer seated lose
     * their puppet and nameplate. Pass null to re-apply the last roster.
     *
     * @param {{ id: number, name: string, team: number | null }[] | null} roster
     */
    setRoster(roster) {
      if (roster) {
        for (const s of slots) s.seated = false;
        for (const e of roster) {
          const s = slots[e.id];
          if (!s) continue;
          s.seated = true;
          if (s.name !== e.name) {
            s.name = e.name;
            s.tag.w = plateWidth(e.name);
            if (s.plate) s.plate.textContent = e.name;
          }
          s.team = e.team ?? null;
        }
        myTeam = slots[self]?.seated ? slots[self].team : null;
      }
      for (let i = 0; i < MAX_PLAYERS; i++) {
        const s = slots[i];
        if (!s.seated || i === self) {
          if (s.p || s.plate) drop(s);
          continue;
        }
        const tint = tintFor(s.team);
        if (tint !== s.tint) {
          s.tint = tint;
          s.p?.setTint(tint);
        }
        if (s.plate) s.plate.style.color = plateColor(s.team);
      }
    },

    /** A snapshot event (NetClient `event`): flinch on hits, restart motion on respawn. */
    onEvent(e) {
      const s = slots[e.target];
      if (!s?.p || e.target === self) return;
      if (e.type === EventType.HIT) s.p.hit(e.dir, e.lethal);
      else if (e.type === EventType.RESPAWN) s.p.resetMotion();
    },

    /** Hide every nameplate (out-of-play view, scoreboard). */
    setPlatesVisible(on) {
      platesOn = Boolean(on);
    },

    /**
     * The room's tuning (`client.tuning`, from the welcome): attacks are traced from its eye
     * heights, and the avatars follow its move tuning. Pass null for the defaults.
     *
     * @param {{ move: { standEye: number, crouchEye: number } } | null} tuning
     */
    setTuning(tuning) {
      move = tuning?.move ?? DEFAULT_MOVE_TUNING;
      av.setMoveTuning(move);
    },

    /**
     * Once per frame, after `client.update`.
     *
     * @param {number} dt  Seconds since the last frame.
     * @param {ArrayLike<object>} remotes  `client.remotes`: per slot, the codec RemotePlayer fields
     *   plus `visible`, `attacks` (since the last update) and `snapped`.
     */
    update(dt, remotes) {
      const t0 = performance.now();
      frame += 1;
      const cam = G.camera;
      const c = cam.position;
      viewProj.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      frustum.setFromProjectionMatrix(viewProj);
      const w = globalThis.innerWidth || 1;
      const h = globalThis.innerHeight || 1;
      const losSlot = frame % MAX_PLAYERS;
      drawn = 0;
      let wanted = 0;
      for (let i = 0; i < MAX_PLAYERS; i++) {
        const s = slots[i];
        const r = remotes[i];
        if (i === self || !s.seated || !r?.visible) {
          if (s.p) s.p.root.visible = false;
          hidePlate(s);
          continue;
        }
        if (s.p && s.gen !== av.generation) drop(s);
        if (!s.p) spawn(s);
        const p = s.p;
        p.root.visible = true;
        drawn += 1;
        const pose = s.pose;
        pose.x = r.x;
        pose.y = r.y;
        pose.z = r.z;
        pose.yaw = r.yaw;
        pose.pitch = r.pitch;
        pose.crouch = r.crouch;
        pose.ads = r.ads;
        pose.weapon = r.weapon;
        pose.alive = r.inPlay;
        if (r.snapped) {
          p.resetMotion();
          s.acc = 0;
        }
        s.acc += dt;
        const d2 = (r.x - c.x) ** 2 + (r.y - c.y) ** 2 + (r.z - c.z) ** 2;
        sphere.center.set(r.x, r.y + 0.9, r.z);
        const seen = frustum.intersectsSphere(sphere);
        const every = !seen ? 8 : d2 < NEAR2 ? 1 : d2 < MID2 ? 2 : 4;
        const full = r.snapped || (frame + i) % every === 0;
        p.setPose(pose, full ? s.acc : 0, full);
        if (full) s.acc = 0;
        p.setFar?.(d2 > FAR2);
        if (r.attacks > 0 && r.inPlay) attack(s, r, Math.min(3, r.attacks));

        if (!platesOn || !doc || !r.inPlay) {
          hidePlate(s);
          continue;
        }
        const mate = myTeam !== null && s.team === myTeam;
        const max = mate ? PLATE_TEAM_M : PLATE_OTHER_M;
        if (d2 > max * max) {
          hidePlate(s);
          continue;
        }
        if (!mate && i === losSlot) {
          const dist = Math.sqrt(d2);
          dir
            .copy(p.headPos)
            .sub(c)
            .divideScalar(dist || 1);
          const hit = G.physics?.raycast(c, dir, dist);
          s.los = !hit || hit.dist >= dist - 0.6;
        }
        v.copy(p.headPos).project(cam);
        const on =
          (mate || s.los) && v.z > -1 && v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1;
        if (!on) {
          hidePlate(s);
          continue;
        }
        const t = s.tag;
        t.x = (v.x * 0.5 + 0.5) * w;
        t.y = (0.5 - v.y * 0.5) * h;
        t.d2 = d2;
        order[wanted] = i;
        wanted += 1;
      }
      // Of the plates that want to show, any that overlaps a nearer one stays hidden (`plateCut`).
      // It keeps an element with its name, so test tools can still find it.
      declutterPlates(tags, order, wanted);
      for (let k = 0; k < wanted; k++) {
        const s = slots[order[k]];
        const t = s.tag;
        if (t.cut && !s.plate) plateFor(s);
        showPlate(s, !t.cut, t.x, t.y);
      }
      const cost = performance.now() - t0;
      ms += (cost - ms) * 0.05;
    },

    /** The smoothed cost of `update`, in ms. */
    get msPerFrame() {
      return ms;
    },
    /** Puppets drawn on the last update. */
    get count() {
      return drawn;
    },
    /** The puppet for a slot, if any (tests, match screens). */
    puppet(slot) {
      return slots[slot]?.p ?? null;
    },
    /**
     * Whether the declutter hid a slot's nameplate on the last update: the plate would show, but
     * a nearer player's plate overlaps it. Its element stays in #net-plates, hidden, with the
     * name. False for a plate that shows or is hidden for another reason. For test tools.
     */
    plateCut(slot) {
      return slots[slot]?.tag.cut === true;
    },

    dispose() {
      for (const s of slots) drop(s);
      av.dispose();
      group.removeFromParent();
      layer?.remove();
      layer = null;
    },
  };
}
