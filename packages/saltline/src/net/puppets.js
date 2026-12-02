/**
 * The built-in figure for remote players: the single-player bot rig (game/enemies.js
 * `buildBotRig`, skinned by `z5`) posed from interpolated network state. It has the bot's gait,
 * primary raise and knock-down, without its AI, events or rng.
 *
 * The head centre sits on the hit volume's eye height, eased like the sim's from the room's
 * `standEye` standing to its `crouchEye` crouched, and the legs bend to keep the feet down, so what
 * is drawn is what the server tests (packages/sim/src/saltline/hitbox.ts). Player yaw (0 faces -z)
 * is turned to the rig's +z.
 *
 * Moved out of game/enemies.js with the same maths, except that the room's move tuning now sets
 * the eye heights, the eye rate and the speed past which the primary is lowered for a sprint.
 */
import { DEFAULT_MOVE_TUNING } from '@folktown/sim/saltline';
import { MeshBasicMaterial, Vector3 } from 'three';
import { BotDims, buildBotRig, z5 } from '../game/enemies.js';

const clamp = (x, lo, hi) => Math.min(Math.max(x, lo), hi);

/** Smoothstep of `v` over [x0, x1]. */
const ease = (x0, x1, v) => {
  const h = clamp((v - x0) / (x1 - x0), 0, 1);
  return h * h * (3 - 2 * h);
};

/** Faster than this (m/s) counts as sprinting: halfway between the room's walk and sprint. */
export const sprintFrom = (move) => (move.walkSpeed + move.sprintSpeed) / 2;

/**
 * @param {object} G  The game (`window.__G`): `mats`.
 * @param {{ onStep?: ((p: object, speed: number, crash: boolean) => void) | null }} [options]
 *   `onStep(puppet, speed, crash)`: a foot came down (crash: the body hit the ground), for
 *   footstep sounds.
 */
export function createPuppetFactory(G, { onStep = null } = {}) {
  let def = null;
  let base = null;
  let gearIx = 1;
  let move = DEFAULT_MOVE_TUNING;
  const live = new Set();
  const v0 = new Vector3();
  const D = BotDims;
  const a2 = D.thigh * D.thigh;
  const b2 = D.shin * D.shin;
  const ankle = D.hip - D.thigh - D.shin;
  const gear = (tint) =>
    G.mats.get(
      'armor_white',
      tint == null
        ? { triplanar: true, vertexColors: true }
        : { triplanar: true, vertexColors: true, color: tint },
    );
  /** The eye height above the feet at crouch amount `c` (0 standing, 1 crouched). */
  const eyeAt = (c) => move.standEye + (move.crouchEye - move.standEye) * c;

  /** @param {{ tint?: number | null }} [options] */
  function create({ tint = null } = {}) {
    if (!def) {
      def = buildBotRig();
      gearIx = def.slots.indexOf('gear');
      const e = G.mats.emissive(0xffffff, 1);
      const glow = e?.isMeshBasicMaterial ? e.clone() : new MeshBasicMaterial();
      glow.color.setRGB(1, 1, 1);
      glow.vertexColors = true;
      glow.needsUpdate = true;
      base = {
        cloth: G.mats.get('glove_fabric', { triplanar: true, vertexColors: true }),
        metal: G.mats.get('gunmetal', { triplanar: true, vertexColors: true }),
        glow,
      };
    }
    const rig = z5(
      def,
      { cloth: base.cloth, gear: gear(tint), metal: base.metal, glow: base.glow },
      { radius: 1.25, center: [0, 0.9, 0] },
    );
    const bones = rig.bones;
    const legs = [
      [bones.thighL, bones.shinL, bones.footL, 1],
      [bones.thighR, bones.shinR, bones.footR, -1],
    ];
    rig.group.rotation.order = 'YXZ';
    rig.group.name = 'puppet';

    const P = {
      root: rig.group,
      rig,
      /** The nameplate anchor, a little above the head (world). */
      headPos: new Vector3(),
      vel: new Vector3(),
      last: new Vector3(),
      has: false,
      t: 0,
      yaw: 0,
      alive: true,
      crouch: 0,
      ads: 0,
      ready: 0.85,
      aimPitch: 0,
      gait: 0,
      gaitAmt: 0,
      recoil: 0,
      flinch: 0,
      downT: -1,
      downDir: -1,
      downSide: 0.25,
      tilt: 0,
      roll: 0,
      drop: 0,

      /**
       * Places the root every call; `full` also poses the bones, with `k` the seconds since the
       * last full pose (callers thin this out with distance).
       *
       * @param {{ x: number, y: number, z: number, yaw: number, pitch: number,
       *   crouch: boolean | number, ads: boolean | number, weapon: number, alive: boolean,
       *   vx?: number, vz?: number }} s  `x, y, z` are the feet. The figure always holds its
       *   primary, so `weapon` is unused.
       */
      setPose(s, k = 0, full = true) {
        const x = s.x;
        const y = s.y;
        const z = s.z;
        const alive = s.alive !== false;
        if (alive !== P.alive) {
          P.alive = alive;
          if (alive) revive();
          else {
            P.downT = 0;
            P.ready = Math.min(P.ready, 0.4);
          }
        }
        if (full) {
          if (Number.isFinite(s.vx)) P.vel.set(s.vx, 0, s.vz);
          else if (P.has && k > 0) {
            v0.set((x - P.last.x) / k, 0, (z - P.last.z) / k);
            if (v0.lengthSq() > 400) P.vel.set(0, 0, 0);
            else P.vel.lerp(v0, 1 - Math.exp(-12 * k));
          }
          P.last.set(x, y, z);
          P.has = true;
          P.yaw = s.yaw;
          P.t += k;
          if (P.alive) {
            const sp = Math.hypot(P.vel.x, P.vel.z);
            const want = (+s.ads || 0) > 0.5 ? 1 : sp > sprintFrom(move) ? 0.35 : 0.85;
            P.crouch += ((+s.crouch || 0) - P.crouch) * (1 - Math.exp(-move.eyeRate * k));
            P.ads += ((+s.ads || 0) - P.ads) * (1 - Math.exp(-12 * k));
            P.ready += (want - P.ready) * (1 - Math.exp(-6 * k));
            P.aimPitch = s.pitch;
          } else knockDown(k);
          pose(k);
        } else P.yaw = s.yaw;
        rig.group.position.set(x, y, z);
        rig.group.rotation.set(P.tilt, P.yaw + Math.PI, P.roll);
        P.headPos.set(x, y + eyeAt(P.crouch) + 0.32, z);
      },
      /** Attacks since the last snapshot: primary recoil. */
      kick(n = 1) {
        P.recoil = Math.min(1.5, P.recoil + 0.6 * n);
      },
      /**
       * A hit. `fromYaw` (world yaw from the player toward the source, 0 = -z) picks the fall
       * direction if it is lethal.
       */
      hit(fromYaw, lethal = false) {
        P.flinch = Math.min(1.2, P.flinch + 0.5);
        if (Number.isFinite(fromYaw)) {
          // > 0: the source is in front, so the body falls backward
          const f = Math.cos(fromYaw - P.yaw);
          P.downDir = f >= 0 ? -1 : 1;
          if (lethal) P.downSide = Math.sin(fromYaw * 7.3 + P.yaw) * 0.4;
        }
      },
      muzzle(out) {
        rig.group.updateMatrixWorld(true);
        return out.setFromMatrixPosition(bones.muzzle.matrixWorld);
      },
      setTint(tint) {
        rig.mesh.material[gearIx] = gear(tint);
      },
      /** Forgets the velocity estimate (after a teleport or a respawn). */
      resetMotion() {
        P.has = false;
      },
      dispose() {
        rig.group.removeFromParent();
        rig.skeleton.dispose();
        live.delete(P);
      },
    };

    function revive() {
      P.downT = -1;
      P.tilt = 0;
      P.roll = 0;
      P.drop = 0;
      P.has = false;
      P.ready = 0.85;
      P.recoil = 0;
      P.flinch = 0;
      P.vel.set(0, 0, 0);
    }

    // Knocked down: the knees buckle, then the body tips over (createBot's U without the sink,
    // events or position).
    function knockDown(k) {
      if (P.downT < 0) return;
      P.downT += k;
      const t = P.downT;
      if (onStep && t > 0.8 && t - k <= 0.8) onStep(P, 5, true);
      if (t < 2.5) {
        const buckle = ease(0, 0.35, t);
        const fall = ease(0.12, 0.8, t);
        const bounce = t > 0.8 ? Math.sin((t - 0.8) * 14) * Math.exp(-(t - 0.8) * 6) * 0.06 : 0;
        P.crouch = buckle * (1 - fall * 0.6);
        P.tilt = P.downDir * (1.42 * fall + bounce);
        P.roll = P.downSide * fall;
        P.drop = fall * 0.32;
        P.aimPitch += (-0.6 - P.aimPitch) * (1 - Math.exp(-4 * k));
        P.ready *= Math.exp(-3 * k);
      }
    }

    // createBot's I with the crouch from the eye height: the hips are placed so the head centre
    // lands on the eye, and the legs follow by two-bone IK.
    function pose(k) {
      const by = P.yaw + Math.PI;
      const c = Math.cos(by);
      const sn = Math.sin(by);
      const V = P.vel;
      const sp = P.alive ? Math.hypot(V.x, V.z) : 0;
      const fv = V.x * sn + V.z * c;
      const sv = V.x * c - V.z * sn;
      const amt = clamp(sp / 1.6, 0, 1);
      const run = clamp((sp - 2) / 2.2, 0, 1);
      const s0 = Math.sin(P.gait);
      P.gaitAmt += (amt - P.gaitAmt) * (1 - Math.exp(-8 * k));
      P.gait += k * (sp / (1.15 + run * 0.55)) * Math.PI;
      const sA = Math.sin(P.gait);
      const cA = Math.cos(P.gait);
      const Gm = P.gaitAmt;
      const fN = sp > 0.05 ? fv / sp : 1;
      const sN = sp > 0.05 ? sv / sp : 0;
      const cr = P.crouch;
      const swing = (0.4 + run * 0.28) * Gm * (1 - cr * 0.4);
      if (onStep && P.alive && Gm > 0.25 && s0 * sA <= 0 && s0 !== sA) onStep(P, sp, false);
      P.recoil *= Math.exp(-9 * k);
      P.flinch *= Math.exp(-6 * k);
      const bob = -Math.abs(cA) * (0.025 + run * 0.025) * Gm;
      const lean = 0.05 + run * 0.16 * Math.max(0, fN) + cr * 0.12 - P.flinch * 0.12;
      const eye = eyeAt(cr);
      const hip = eye - 0.12 - 0.48 * Math.cos(lean) - 0.1;
      const d = clamp(hip - ankle, 0.2, D.thigh + D.shin);
      const knI = Math.PI - Math.acos(clamp((a2 + b2 - d * d) / (2 * D.thigh * D.shin), -1, 1));
      const thI = -Math.acos(clamp((a2 + d * d - b2) / (2 * D.thigh * d), -1, 1));
      for (let i = 0; i < 2; i++) {
        const [th0, sh0, ft0, sg] = legs[i];
        const w = sA * sg;
        const th = -w * swing * fN + thI;
        const kn = Gm * (0.1 + (0.7 + run * 0.6) * Math.max(0, cA * sg)) + knI;
        th0.rotation.set(th, 0, w * swing * sN * 0.7 + sg * 0.035);
        sh0.rotation.x = kn;
        ft0.rotation.x = -(th + kn) * 0.85;
      }
      const rd = P.ready;
      const hipTwist = sA * 0.07 * Gm * fN;
      const worldPitch = lean - P.recoil * 0.04;
      const aimX = -P.aimPitch - worldPitch - P.recoil * 0.06;
      const rest = 0.55 + (P.alive ? Math.sin(P.t * 1.3) * 0.02 : 0.4);
      bones.hips.position.set(0, hip + bob - P.drop, -0.48 * Math.sin(lean) - 0.015);
      bones.hips.rotation.set(0, hipTwist, -sA * 0.03 * Gm);
      bones.spine.rotation.set(lean, -hipTwist, 0);
      bones.chest.rotation.set(-P.recoil * 0.04, 0, P.flinch * 0.1);
      bones.aim.rotation.set(rest + (aimX - rest) * rd, (1 - rd) * 0.42, (1 - rd) * 0.25);
      bones.head.rotation.set(
        -P.aimPitch * 0.6 - worldPitch * 0.8 + (P.alive ? 0 : 0.5),
        0,
        P.alive ? 0 : P.downSide * 0.4,
      );
    }

    live.add(P);
    return P;
  }

  return {
    create,
    get count() {
      return live.size;
    },
    /**
     * The room's move tuning (`tuning.move`, from the welcome): eye heights, eye rate and sprint
     * speed. Null for the defaults.
     */
    setMoveTuning(m) {
      move = m ?? DEFAULT_MOVE_TUNING;
    },
    dispose() {
      for (const p of [...live]) p.dispose();
      base?.glow.dispose();
      def?.geometry.dispose();
      def = null;
      base = null;
    },
  };
}
