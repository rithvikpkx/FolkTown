// Arenas for the shooter on the high-fidelity map: the campus is ~1.8 x 1.25 km, so a match is played in one arena
// (a ~200 m disc around a landmark cluster) at a time. Bots spawn 40-120 m from the player inside the arena, the player
// respawns near the arena centre away from bots, and bots that wander beyond `botLeash` metres are retired and respawn.
// The arena rotates every ROTATE seconds (applied at the next player respawn); fast travel moves it to the nearest arena.
// URL: ?arena=<id> pins one, ?arena=free disables arenas (bots spawn around the player anywhere, the old behaviour).
import { Vector3 } from 'three';

export const ARENAS = [
  { id: 'belltower', label: 'Bell Tower & WALC', x: 30, z: -40 },
  { id: 'union', label: 'Union & Stewart', x: 180, z: 270 },
  { id: 'founders', label: 'Math, CL50 & Founders Park', x: -120, z: 170 },
  { id: 'lawson', label: 'Lawson & Armory', x: -210, z: -60 },
  { id: 'honors', label: 'Honors & Hagle', x: -440, z: 40 },
  { id: 'krach', label: 'Krach, Windsor & Córdova', x: -630, z: -40 },
  { id: 'stadium', label: 'Stadium Mall & Mackey', x: -170, z: -520 },
  { id: 'cary', label: 'Cary Quad', x: -330, z: -560 },
  { id: 'slayter', label: 'Slayter Hill', x: -718, z: -507 },
  { id: 'statue', label: 'Boilermaker statue', x: -250, z: -780 },
  { id: 'third-west', label: '3rd & West', x: -1322, z: 47 },
];
const ROTATE = 180, RADIUS = 110;
const param = (k) => (typeof location !== 'undefined' ? new URLSearchParams(location.search).get(k) : null);

export function createArenas(G, nav, { now = () => performance.now() / 1000 } = {}) {
  const pin = param('arena');
  if (pin === 'free') return null;
  const walk = (x, z) => nav.isWalkable(x, z);
  // drop arenas whose centre area is mostly blocked (e.g. outside the baked bounds)
  const usable = ARENAS.filter((a) => { let n = 0; for (let k = 0; k < 24; k++) { const r = 10 + (k % 4) * 25, t = k * 2.4; if (walk(a.x + Math.cos(t) * r, a.z + Math.sin(t) * r)) n++; } return n >= 6; });
  let cur = usable.find((a) => a.id === pin) || usable[0] || ARENAS[0], since = now(), pending = null;
  const los = (a, b) => { try { return G.physics.lineOfSight(a, b); } catch { return false; } };
  const gy = (x, z) => (G.terrain ? G.terrain.heightAt(x, z) : 0); // feet on the campus terrain
  const nearest = (x, z) => usable.reduce((b, a) => (Math.hypot(a.x - x, a.z - z) < Math.hypot(b.x - x, b.z - z) ? a : b), usable[0] || cur);

  const api = {
    get current() { return cur; },
    botLeash: 200,
    list: usable,
    /** position for a new bot: 40-120 m from the player, inside the arena, walkable, preferring no line of sight */
    botSpawn(pp) {
      let best = null, bs = -1e9;
      const eye = new Vector3(pp.x, gy(pp.x, pp.z) + 1.6, pp.z), q = new Vector3();
      for (let k = 0; k < 24; k++) {
        const a = G.rng ? G.rng() * 6.2832 : Math.random() * 6.2832, d = 40 + (G.rng ? G.rng() : Math.random()) * 80;
        let x = pp.x + Math.cos(a) * d, z = pp.z + Math.sin(a) * d;
        const dc = Math.hypot(x - cur.x, z - cur.z);
        if (dc > RADIUS + 40) { const t = (RADIUS + 40) / dc; x = cur.x + (x - cur.x) * t; z = cur.z + (z - cur.z) * t; } // pull into the arena
        if (!walk(x, z)) continue;
        const dp = Math.hypot(x - pp.x, z - pp.z);
        if (dp < 25) continue;
        let s = -Math.abs(dp - 70) * 0.3 + Math.random() * 8;
        if (!los(q.set(x, gy(x, z) + 1, z), eye)) s += 20;
        if (s > bs) { bs = s; best = new Vector3(x, gy(x, z), z); }
      }
      return best;
    },
    /** player respawn: near the arena centre, far from live bots */
    playerRespawn(bots = []) {
      if (pending) { cur = pending; pending = null; since = now(); }
      else if (!pin && !G.net && usable.length > 1 && now() - since > ROTATE) { cur = usable[(usable.indexOf(cur) + 1) % usable.length]; since = now(); } // net: online the server picks the arena
      let best = null, bs = -1;
      for (let k = 0; k < 40; k++) {
        const a = Math.random() * 6.2832, r = Math.sqrt(Math.random()) * RADIUS * 0.7, x = cur.x + Math.cos(a) * r, z = cur.z + Math.sin(a) * r;
        if (!walk(x, z)) continue;
        const d = bots.reduce((m, b) => Math.min(m, Math.hypot(b.x - x, b.z - z)), 200);
        if (d > bs) { bs = d; best = { x, z }; }
      }
      if (!best) { const p = nav.randomPoint({ x: cur.x, z: cur.z }, RADIUS); best = { x: p.x, z: p.z }; }
      return { pos: new Vector3(best.x, gy(best.x, best.z), best.z), yaw: Math.atan2(-(cur.x - best.x), -(cur.z - best.z)) };
    },
    /** fast travel: the arena follows the player (immediately; bots are retired by the caller) */
    moveTo(x, z) { const a = nearest(x, z); if (a) { cur = a; since = now(); pending = null; } return cur; },
    /** online: the arena the server picked (net/match-ui.js); null for an unknown id */
    setCurrent(id) { const a = ARENAS.find((q) => q.id === id); if (a) { cur = a; since = now(); pending = null; } return a || null; }, // net:
    /** true when a bot at (x,z) is out of the fight (too far from the player) */
    leashed(bx, bz, px, pz) { return Math.hypot(bx - px, bz - pz) > api.botLeash; },
  };
  return api;
}
