/** Shared test fixtures: a small collision world and seeded play. */

import { quantizeCommand } from '@folktown/shared/net';
import { Btn, type Command, createWorld, Rng, type World } from '@folktown/sim/saltline';

/** Open ground with a wall, a step and a ledge; past x = 30 is the sea. */
export function testWorld(): World {
  const w = createWorld();
  w.addBox([4, 0, -6], [5, 3, 6]);
  w.addBox([-6, 0, -2], [-3, 0.4, 2]);
  w.addBox([-12, 0, 4], [-8, 1.2, 8]);
  return w;
}

/** Seeded play: controls held for 5–35 ticks, a drifting view, taps of jump, reload and slots. */
export class Inputs {
  private readonly rng: Rng;
  private hold = 0;
  private moveX = 0;
  private moveZ = 0;
  private turn = 0;
  private held = 0;
  private yaw = 0;
  private pitch = 0;

  constructor(seed: number) {
    this.rng = new Rng(seed);
  }

  /** Sets the next tick's controls (move, view and buttons) and leaves the rest of `out` alone. */
  fill(out: Command): Command {
    const r = this.rng;
    this.hold--;
    if (this.hold <= 0) {
      this.hold = 5 + r.int(31);
      this.moveX = r.float() < 0.3 ? 0 : r.range(-1, 1);
      this.moveZ = r.float() < 0.2 ? 0 : r.range(-1, 1);
      this.turn = r.range(-0.08, 0.08);
      this.held = 0;
      if (r.float() < 0.35) this.held |= Btn.SPRINT;
      if (r.float() < 0.15) this.held |= Btn.CROUCH;
      if (r.float() < 0.25) this.held |= Btn.ADS;
      if (r.float() < 0.4) this.held |= Btn.ATTACK;
    }
    this.yaw += this.turn;
    this.pitch = Math.max(-1.4, Math.min(1.4, this.pitch + r.range(-0.03, 0.03)));
    let buttons = this.held;
    const tap = r.float();
    if (tap < 0.02) buttons |= Btn.JUMP;
    else if (tap < 0.026) buttons |= Btn.RELOAD;
    else if (tap < 0.032) buttons |= r.float() < 0.5 ? Btn.SLOT1 : Btn.SLOT2;
    out.moveX = this.moveX;
    out.moveZ = this.moveZ;
    out.yaw = this.yaw;
    out.pitch = this.pitch;
    out.buttons = buttons;
    return out;
  }

  /** The next command for `seq`, quantized as the server decodes it (viewTick 0). */
  next(seq: number, out: Command): Command {
    this.fill(out);
    out.seq = seq;
    out.viewTick = 0;
    return quantizeCommand(out);
  }
}
