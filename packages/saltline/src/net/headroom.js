/**
 * Uncrouch clearance on the single-player physics: audio.js `F()` (2545–2562), a linear scan over
 * every box. The `?core=shared` mover (local-player.js `liveWorld`) runs it, and the collision
 * bake's live probes (bake-export.js `probeLive`) check the port against it, so both use this one
 * copy. No imports: tools/net/collision-bake.mjs loads bake-export.js in Node.
 *
 * @param {ArrayLike<{ min: { x: number, y: number, z: number },
 *   max: { x: number, y: number, z: number }, bulletOnly?: boolean }>} boxes  `G.physics.boxes`.
 * @param {{ x: number, y: number, z: number }} pos  The feet.
 * @param {number} radius  The capsule radius; the scan uses 90 % of it.
 * @param {number} crouchHeight
 * @param {number} standHeight
 * @returns {boolean} True when no box blocks standing up.
 */
export function headroomClear(boxes, pos, radius, crouchHeight, standHeight) {
  const r = radius * 0.9;
  const lo = pos.y + crouchHeight - 0.05;
  const hi = pos.y + standHeight;
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (
      !b.bulletOnly &&
      !(pos.x + r < b.min.x || pos.x - r > b.max.x || pos.z + r < b.min.z || pos.z - r > b.max.z) &&
      b.min.y < hi &&
      b.max.y > lo
    ) {
      return false;
    }
  }
  return true;
}
