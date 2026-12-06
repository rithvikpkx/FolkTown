// ?walk=1: the campus with no weapons, bots or HUD, at ultra quality, to judge how it looks.
// Hooks: boot.js swaps in walkQuality, walkInput and walkPlayer when params.walk is set, and stubs everything else.
// hifi/index.js builds the same map as the shooter and fills in G.walkSolids, G.walkTrees, G.walkFloor and G.walkRegion.
import { Vector3 } from 'three';
import { fetchZone } from './index.js';
import { applyEarly } from './env/sky.js';

// sun/fog constants are cloned by render init, so they must change at import time, and only in walk mode
if (typeof location !== 'undefined' && /[?&]walk=(?!0)/.test(location.search)) applyEarly();

const EDGE = 14; // soft boundary: walking slows to a crawl over the last EDGE metres
const EYE = 1.7, R = 0.4;
const R_BOX = 0.32; // hotspot boxes: the shooter capsule's radius, so every doorway and aisle the shooter fits through still passes

export const walkQuality = (q) => ({ ...q, shadow: 6144, tex: 2048, ao: true, bloom: true, msaa: 4, scale: 1 });

export async function buildWalk(G) {
  return (await import('./hifi/index.js')).buildHifi(G, await fetchZone(), { walk: true });
}

// push a circle out of a polygon (inside or within R of an edge)
function pushOut(pos, poly) {
  const bb = poly.bb; // [minX, minZ, maxX, maxZ] (hifi solids): skip far polygons
  if (bb && (pos.x < bb[0] - R || pos.x > bb[2] + R || pos.z < bb[1] - R || pos.z > bb[3] + R)) return;
  let inside = false, best = Infinity, bx = 0, bz = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, az] = poly[j], [cx, cz] = poly[i];
    if ((az > pos.z) !== (cz > pos.z) && pos.x < ((cx - ax) * (pos.z - az)) / (cz - az) + ax) inside = !inside;
    const dx = cx - ax, dz = cz - az, t = Math.max(0, Math.min(1, ((pos.x - ax) * dx + (pos.z - az) * dz) / (dx * dx + dz * dz || 1)));
    const qx = ax + dx * t, qz = az + dz * t, d = Math.hypot(pos.x - qx, pos.z - qz);
    if (d < best) { best = d; bx = qx; bz = qz; }
  }
  if (!inside && best >= R) return;
  const d = best || 1e-6, k = inside ? -1 : 1; // inside: step to the nearest edge point, then R beyond it
  const nx = (k * (pos.x - bx)) / d, nz = (k * (pos.z - bz)) / d;
  pos.x = bx + nx * R; pos.z = bz + nz * R;
}

export function walkInput() {
  const keys = new Set(), look = { dx: 0, dy: 0 };
  const el = () => document.getElementById('view');
  addEventListener('keydown', (e) => keys.add(e.code));
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  addEventListener('mousemove', (e) => { if (document.pointerLockElement === el()) { look.dx += e.movementX; look.dy += e.movementY; } });
  const hint = Object.assign(document.createElement('div'), { textContent: 'Click to look around  ·  WASD walk  ·  Shift run  ·  Space jump  ·  Y fly  ·  Esc releases the mouse' });
  hint.style.cssText = 'position:absolute;left:50%;bottom:6%;transform:translateX(-50%);z-index:60;padding:8px 16px;border-radius:4px;background:rgba(0,0,0,.55);color:#eee;font:13px system-ui,sans-serif;pointer-events:none;transition:opacity 1.5s;white-space:nowrap';
  document.getElementById('app').appendChild(hint);
  const fade = () => (hint.style.opacity = 0);
  setTimeout(fade, 14000);
  document.addEventListener('pointerlockchange', () => document.pointerLockElement && setTimeout(fade, 3000));
  addEventListener('mousedown', () => { try { el().requestPointerLock(); } catch {} });
  return { keys, look, update() {}, endFrame() { look.dx = look.dy = 0; }, requestLock() {}, exitLock() {}, down: () => false, pressed: () => false };
}

export function walkPlayer(G) {
  const S0 = G.walkStart || { x: 8, z: 0, yaw: -Math.PI / 2 }; // hifi: spawn or ?at=<id> viewpoint
  const REGION = G.walkRegion;
  // ground: G.walkFloor(x, z, feetY) (hifi: hotspot floors/boxes + terrain), else the terrain heightfield, else flat 0
  const ground = (x, z, feet) => (G.walkFloor ? G.walkFloor(x, z, feet) : G.terrain ? G.terrain.heightAt(x, z) : 0) ?? 0;
  const y0 = ground(S0.x, S0.z, Infinity);
  const p = {
    pos: new Vector3(S0.x, y0, S0.z), vel: new Vector3(), yaw: S0.yaw, pitch: 0, health: 100, maxHealth: 100, alive: true, onGround: true,
    sprinting: false, crouching: false, ads: 0, speed: 0, eye: new Vector3(S0.x, y0 + EYE, S0.z), forward: new Vector3(1, 0, 0), enabled: true,
    reset() {}, damage() {}, heal() {}, addRecoil() {}, addShake() {}, update() {},
  };
  const cam = G.camera;
  cam.rotation.order = 'YXZ';
  G.game = {
    state: 'playing', start() {},
    update(dt) {
      const { keys, look } = G.input;
      p.yaw -= look.dx * 0.0022; p.pitch = Math.max(-1.5, Math.min(1.5, p.pitch - look.dy * 0.0022));
      const f = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0), r = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
      p.sprinting = keys.has('ShiftLeft') || keys.has('ShiftRight');
      const sp = (p.sprinting ? 7.2 : 3.9) / Math.hypot(f || 0, r || 0, 1e-9) * (f || r ? 1 : 0);
      const s = Math.sin(p.yaw), c = Math.cos(p.yaw);
      // soft edge: the last EDGE metres slow walking to 15% so the world end is felt, not hit
      const e = Math.min(p.pos.x - REGION.minX, REGION.maxX - p.pos.x, p.pos.z - REGION.minZ, REGION.maxZ - p.pos.z), soft = e >= EDGE ? 1 : 0.15 + 0.85 * Math.max(0, e) / EDGE;
      p.pos.x += (-s * f + c * r) * sp * soft * dt; p.pos.z += (-c * f - s * r) * sp * soft * dt;
      p.speed = f || r ? sp / 1 : 0;
      if (p.onGround && keys.has('Space')) { p.vel.y = 5; p.onGround = false; }
      const feet = p.pos.y;
      p.vel.y -= 14 * dt; p.pos.y += p.vel.y * dt;
      const fl = ground(p.pos.x, p.pos.z, feet);
      if (p.pos.y <= fl) { p.pos.y = fl; p.vel.y = 0; p.onGround = true; }
      else if (p.onGround && p.vel.y <= 0 && p.pos.y - fl < 0.45) { p.pos.y = fl; p.vel.y = 0; } // follow slopes / steps down
      else p.onGround = false;
      for (let k = 0; k < 2; k++) {
        // y-ranged hotspot solids (poly.y0/y1, hifi/index.js ySolid): walk under ones based above head height and over
        // ones topped within a step (makeWalkFloor lifts the feet onto elevated tops); everything else is a full-height wall
        const fy = p.pos.y;
        for (const poly of G.walkSolids || []) if (!(poly.y1 <= fy + 0.45 || poly.y0 >= fy + 1.9)) pushOut(p.pos, poly);
        // hotspot boxes (counters, posts, partitions, furniture; hifi/hotspots.js makeWalkBoxes grid), same y rule
        if (G.walkBoxes) G.walkBoxes.push(p.pos, fy, R_BOX);
        for (const t of G.walkTrees || []) {
          const dx = p.pos.x - t.x, dz = p.pos.z - t.z, d = Math.hypot(dx, dz), m = R + (t.radius || 0.3);
          if (d < m) { p.pos.x = t.x + (dx / (d || 1)) * m; p.pos.z = t.z + (dz / (d || 1)) * m; }
        }
      }
      p.pos.x = Math.max(REGION.minX + 0.5, Math.min(REGION.maxX - 0.5, p.pos.x));
      p.pos.z = Math.max(REGION.minZ + 0.5, Math.min(REGION.maxZ - 0.5, p.pos.z));
      p.eye.set(p.pos.x, p.pos.y + EYE, p.pos.z);
      cam.position.copy(p.eye); cam.rotation.set(p.pitch, p.yaw, 0);
      p.forward.set(-s, 0, -c);
    },
  };
  return p;
}
