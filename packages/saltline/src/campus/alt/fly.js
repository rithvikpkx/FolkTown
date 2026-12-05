// Creative-style fly mode for the shooter (/) and walk mode (?walk=1). Hook: boot.js calls installFly(G) once the player
// and game exist. Toggle: Y, or double-tap Space. While flying: no gravity, no collision, no damage, no head bob/footsteps;
// WASD moves relative to the view yaw, Space rises, Shift or C descends, Ctrl (or double-tap-and-hold W) flies 3x faster,
// the mouse wheel changes the base speed. Turning it off lowers the player straight down onto the floor under them (the
// nearest free spot outside a building if they are inside one), never inside geometry.
// While airborne the camera far plane grows with height above the terrain (and the near plane with it, for depth
// precision), so the whole map stays visible from ~400 m. Both are restored on landing.
// Console: __fly.toggle(), __fly.state(), __fly.set(on), __fly.flyTo(x, y, z, yaw, pitch), __fly.cancel().
import { Euler, Vector3 } from 'three';

const SPEEDS = [3, 5, 8, 12, 18, 26, 38, 55, 80, 120, 180]; // base speeds (m/s) the wheel steps through
const BOOST = 3, VERT = 0.85, ACCEL = 6, DECEL = 3.2, R = 0.36, H = 1.8;
const MAX_Y = 1500, MAX_XZ = 8000;

export function installFly(G) {
  const p = G.player, cam = G.camera;
  if (!p || !cam || G.fly) return G.fly || null;
  const walk = !!G.params.walk;
  const keys = new Set();
  const vel = new Vector3(), eul = new Euler(0, 0, 0, 'YXZ');
  const S = { frames: 0, on: false, landing: null, si: 4, lastSpace: 0, lastW: 0, wBoost: false, far0: cam.far, near0: cam.near, eye: 1.7, inv0: false, protect: 0, show: 0 };
  const base = () => SPEEDS[S.si];

  // ---- HUD badge ----
  const badge = document.createElement('div');
  badge.id = 'ft-fly-badge';
  badge.style.cssText = 'position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:70;padding:4px 12px;border-radius:999px;background:rgba(10,12,14,.62);border:1px solid rgba(207,185,145,.55);color:#f3ead6;font:600 12px/1.4 system-ui,sans-serif;letter-spacing:.06em;pointer-events:none;display:none;white-space:nowrap;transition:transform .15s';
  (document.getElementById('app') || document.body).appendChild(badge);
  const fmt = (v) => (v >= 10 ? Math.round(v) : v.toFixed(1));
  function drawBadge(dt) {
    if (!S.on && !S.landing) { badge.style.display = 'none'; return; }
    badge.style.display = 'block';
    S.show = Math.max(0, S.show - dt);
    const gy = groundY(p.pos.x, p.pos.z), alt = Math.max(0, p.pos.y - gy);
    const boost = S.on && (keys.has('ControlLeft') || keys.has('ControlRight') || S.wBoost);
    badge.innerHTML = S.landing
      ? '<span style="color:#cfb991">FLY</span> &nbsp;landing…'
      : `<span style="color:#cfb991">FLY</span> &nbsp;${fmt(base() * (boost ? BOOST : 1))} m/s${boost ? ' ×3' : ''} &nbsp;·&nbsp; ${Math.round(alt)} m` +
        (S.show > 0 ? ` &nbsp;<span style="opacity:.75">speed ${S.si + 1}/${SPEEDS.length}</span>` : '');
    badge.style.transform = `translateX(-50%) scale(${S.show > 0 ? 1.12 : 1})`;
  }

  // ---- environment queries ----
  const terrainY = (x, z) => (G.terrain ? G.terrain.heightAt(x, z) : 0);
  const groundY = (x, z) => { try { return terrainY(x, z); } catch { return 0; } };
  const inPoly = (poly, x, z) => {
    let ins = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [ax, az] = poly[j], [bx, bz] = poly[i];
      if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) ins = !ins;
    }
    return ins;
  };
  const inFlat = (f, x, z) => { // flat [x0,z0,x1,z1,...]
    let ins = false;
    for (let i = 0, j = f.length - 2; i < f.length; j = i, i += 2) {
      const ax = f[j], az = f[j + 1], bx = f[i], bz = f[i + 1];
      if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) ins = !ins;
    }
    return ins;
  };
  // walk mode: walkSolids are polygons, infinite-height unless they carry a y-range (poly.y0/y1, hifi/index.js ySolid; same
  // step/head rule as walk.js); the floor is G.walkFloor(x, z, feet) (hotspot floors + terrain)
  const walkBlocked = (x, z, feet = NaN) => {
    for (const poly of G.walkSolids || []) {
      if (poly.y1 <= feet + 0.45 || poly.y0 >= feet + 1.9) continue;
      const bb = poly.bb;
      if (bb && (x < bb[0] - R || x > bb[2] + R || z < bb[1] - R || z > bb[3] + R)) continue;
      if (inPoly(poly, x, z)) return true;
    }
    for (const t of G.walkTrees || []) if (Math.hypot(x - t.x, z - t.z) < R + (t.radius || 0.3)) return true;
    return false;
  };
  const walkFloor = (x, z, feet) => { try { return (G.walkFloor ? G.walkFloor(x, z, feet) : terrainY(x, z)) ?? terrainY(x, z); } catch { return terrainY(x, z); } };
  // shooter: physics boxes/prisms. Floor = highest wide box top below the feet (roofs, slabs; not tree trunks), else terrain.
  const boxesNear = (x, z, r) => ((G.physics && G.physics.boxes) || []).filter((b) => !b.bulletOnly && b.max.x > x - r && b.min.x < x + r && b.max.z > z - r && b.min.z < z + r);
  const covers = (b, x, z, pad = 0) => x >= b.min.x - pad && x <= b.max.x + pad && z >= b.min.z - pad && z <= b.max.z + pad && (!b.poly || pad > 0 || inFlat(b.poly, x, z));
  const physFloor = (list, x, z, feet) => {
    let y = groundY(x, z);
    for (const b of list) if (b.max.y <= feet + 0.3 && b.max.y > y && b.max.x - b.min.x > 2.5 && b.max.z - b.min.z > 2.5 && covers(b, x, z)) y = b.max.y;
    return y;
  };
  const physClear = (list, x, z, y) => {
    for (const b of list) {
      if (b.min.y >= y + H || b.max.y <= y + 0.25) continue;
      if (x + R < b.min.x || x - R > b.max.x || z + R < b.min.z || z - R > b.max.z) continue;
      if (b.poly && !inFlat(b.poly, x, z) && !nearEdge(b.poly, x, z)) continue;
      return false;
    }
    return true;
  };
  const nearEdge = (f, x, z) => {
    for (let i = 0, j = f.length - 2; i < f.length; j = i, i += 2) {
      const ax = f[j], az = f[j + 1], dx = f[i] - ax, dz = f[i + 1] - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      if (Math.hypot(x - ax - dx * t, z - az - dz * t) < R) return true;
    }
    return false;
  };
  const clampXZ = (x, z) => {
    const b = walk ? G.walkRegion && { min: { x: G.walkRegion.minX, z: G.walkRegion.minZ }, max: { x: G.walkRegion.maxX, z: G.walkRegion.maxZ } } : G.physics && G.physics.bounds;
    if (!b) return [x, z];
    return [Math.max(b.min.x + 1, Math.min(b.max.x - 1, x)), Math.max(b.min.z + 1, Math.min(b.max.z - 1, z))];
  };

  /** where to set down from (x, y, z): straight below if free, else the nearest free spot (rings out to 250 m) */
  function landing(x0, y0, z0) {
    [x0, z0] = clampXZ(x0, z0);
    if (walk) {
      const ok = (x, z, y = Infinity) => !walkBlocked(x, z, walkFloor(x, z, y));
      if (ok(x0, z0, y0)) return { x: x0, y: walkFloor(x0, z0, y0), z: z0 };
      for (let r = 1.5; r < 250; r += 1.5) {
        const n = Math.ceil((2 * Math.PI * r) / 1.5);
        for (let k = 0; k < n; k++) {
          const a = (k / n) * 2 * Math.PI, [x, z] = clampXZ(x0 + Math.cos(a) * r, z0 + Math.sin(a) * r);
          if (ok(x, z)) return { x, y: walkFloor(x, z, Infinity), z };
        }
      }
      return { x: x0, y: walkFloor(x0, z0, Infinity), z: z0 };
    }
    const list = boxesNear(x0, z0, 260);
    const y = physFloor(list, x0, z0, y0);
    if (physClear(list, x0, z0, y)) return { x: x0, y, z: z0 };
    const nav = G.physics && G.physics.nav;
    for (let r = 1.5; r < 250; r += 1.5) {
      const n = Math.ceil((2 * Math.PI * r) / 1.5);
      for (let k = 0; k < n; k++) {
        const a = (k / n) * 2 * Math.PI, [x, z] = clampXZ(x0 + Math.cos(a) * r, z0 + Math.sin(a) * r);
        let walkable = true;
        try { walkable = !nav || nav.isWalkable(x, z); } catch { /* no nav */ }
        if (!walkable) continue;
        const gy = groundY(x, z);
        if (physClear(list, x, z, gy)) return { x, y: gy, z };
      }
    }
    return { x: x0, y: physFloor(list, x0, z0, Infinity), z: z0 }; // last resort: on top of whatever is there
  }

  // ---- toggling ----
  const travelOpen = () => { const m = document.getElementById('ft-travel-menu'); return !!(m && !m.hidden); };
  const typing = (e) => { const t = e && e.target; return !!(t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)); };
  const canAct = () => {
    if (G.net) return false; // net: no fly mode online (the server moves the player; flying would only desync)
    if (travelOpen()) return false;
    if (walk) return true;
    const g = G.game;
    return !!(g && g.state === 'playing' && p.alive && !(g.menus && g.menus.panelOpen));
  };
  function start() {
    if (S.on) return;
    if (!S.landing) { S.inv0 = !!p.invulnerable; S.far0 = cam.far; S.near0 = cam.near; S.eye = Math.max(0.5, Math.min(2, (p.eye ? p.eye.y - p.pos.y : 1.7) || 1.7)); }
    S.on = true; S.landing = null; S.show = 1.2;
    vel.set(p.vel ? p.vel.x : 0, Math.max(0, p.vel ? p.vel.y : 0), p.vel ? p.vel.z : 0);
    p.flying = true;
    G.events && G.events.emit && G.events.emit('player:fly', { on: true });
  }
  function stop() {
    if (!S.on) return;
    S.on = false; S.wBoost = false;
    S.landing = landing(p.pos.x, p.pos.y, p.pos.z);
    vel.set(0, 0, 0);
  }
  function finish() {
    const L = S.landing; S.landing = null;
    p.pos.set(L.x, L.y, L.z);
    if (p.vel) p.vel.set(0, 0, 0);
    p.onGround = true; p.flying = false;
    cam.far = S.far0; cam.near = S.near0; cam.updateProjectionMatrix();
    S.protect = 1.0; // a moment of grace after touching down
    G.events && G.events.emit && G.events.emit('player:fly', { on: false });
  }
  const toggle = () => (S.on ? stop() : start());

  addEventListener('keydown', (e) => {
    if (typing(e)) return;
    keys.add(e.code);
    if (e.repeat) return;
    if (e.code === 'KeyY' && !e.ctrlKey && !e.metaKey && !e.altKey) { if (canAct()) toggle(); return; }
    const now = performance.now();
    if (e.code === 'Space') {
      if (now - S.lastSpace < 300 && canAct()) { toggle(); S.lastSpace = 0; } else S.lastSpace = now;
    } else if (e.code === 'KeyW') {
      if (S.on && now - S.lastW < 300) S.wBoost = true;
      S.lastW = now;
    }
  });
  addEventListener('keyup', (e) => { keys.delete(e.code); if (e.code === 'KeyW') S.wBoost = false; });
  addEventListener('blur', () => { keys.clear(); S.wBoost = false; });
  // wheel: base speed while flying (only over the 3D view, so the minimap / menus keep their own wheel)
  addEventListener('wheel', (e) => {
    if (!S.on) return;
    const view = G.renderer && G.renderer.domElement;
    if (view && e.target !== view && e.target !== document.body && e.target !== document.documentElement) return;
    e.preventDefault(); e.stopPropagation();
    if (Math.abs(e.deltaY) < 1) return;
    S.si = Math.max(0, Math.min(SPEEDS.length - 1, S.si + (e.deltaY < 0 ? 1 : -1)));
    S.show = 1.4;
  }, { capture: true, passive: false });

  // ---- per-frame ----
  const fwd = new Vector3(), right = new Vector3(), want = new Vector3();
  function look() {
    const L = G.input && G.input.look;
    if (!L) return;
    if (walk) { p.yaw -= L.dx * 0.0022; p.pitch -= L.dy * 0.0022; }
    else { const k = p.lookScale || 1; p.yaw -= L.dx * k; p.pitch -= L.dy * k; }
    p.pitch = Math.max(-1.55, Math.min(1.55, p.pitch));
  }
  function view(dt) {
    const alt = Math.max(0, p.pos.y - groundY(p.pos.x, p.pos.z));
    const far = Math.min(6000, Math.max(S.far0, S.far0 + alt * 6)), near = Math.min(3, Math.max(S.near0, alt * 0.006));
    if (Math.abs(cam.far - far) > 1 || Math.abs(cam.near - near) > 0.01) { cam.far = far; cam.near = near; cam.updateProjectionMatrix(); }
    if (p.eye) p.eye.set(p.pos.x, p.pos.y + S.eye, p.pos.z);
    cam.position.set(p.pos.x, p.pos.y + S.eye, p.pos.z);
    cam.rotation.set(p.pitch, p.yaw, 0, 'YXZ');
    eul.set(p.pitch, p.yaw, 0, 'YXZ');
    if (p.forward) p.forward.set(0, 0, -1).applyEuler(eul);
    p.speed = 0; p.sprinting = false; p.crouching = false; p.onGround = true; // keeps the viewmodel still (no bob / sway)
    if (!walk) p.invulnerable = true;
    drawBadge(dt);
  }
  function fly(dt) {
    look();
    const k = (c) => (keys.has(c) ? 1 : 0);
    let f = k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown'), r = k('KeyD') - k('KeyA');
    if (!walk && !f && !r && G.input && G.input.move && G.input.device === 'pad') { f = G.input.move.y || 0; r = G.input.move.x || 0; }
    const u = k('Space') - Math.max(k('ShiftLeft'), k('ShiftRight'), k('KeyC'));
    const boost = keys.has('ControlLeft') || keys.has('ControlRight') || S.wBoost ? BOOST : 1;
    const sp = base() * boost, s = Math.sin(p.yaw), c = Math.cos(p.yaw);
    fwd.set(-s, 0, -c); right.set(c, 0, -s);
    want.set(0, 0, 0).addScaledVector(fwd, f).addScaledVector(right, r);
    if (want.lengthSq() > 1) want.normalize();
    want.multiplyScalar(sp); want.y = u * sp * VERT;
    const a = 1 - Math.exp(-(want.lengthSq() >= vel.lengthSq() ? ACCEL : DECEL) * dt);
    vel.lerp(want, a);
    if (vel.lengthSq() < 1e-6) vel.set(0, 0, 0);
    p.pos.addScaledVector(vel, dt);
    p.pos.x = Math.max(-MAX_XZ, Math.min(MAX_XZ, p.pos.x)); p.pos.z = Math.max(-MAX_XZ, Math.min(MAX_XZ, p.pos.z));
    p.pos.y = Math.max(groundY(p.pos.x, p.pos.z) - 60, Math.min(MAX_Y, p.pos.y));
    if (p.vel) p.vel.copy(vel);
    view(dt);
  }
  function descend(dt) {
    look();
    const L = S.landing, dy = L.y - p.pos.y, dh = Math.hypot(L.x - p.pos.x, L.z - p.pos.z);
    const v = Math.min(90, Math.max(5, Math.abs(dy) * 3.2)), step = v * dt;
    p.pos.y = Math.abs(dy) <= step ? L.y : p.pos.y + Math.sign(dy) * step;
    if (dh > 0.01) { const m = Math.min(1, Math.max(Math.min(dh, 30 * dt) / dh, 1 - Math.exp(-6 * dt))); p.pos.x += (L.x - p.pos.x) * m; p.pos.z += (L.z - p.pos.z) * m; }
    if (p.vel) p.vel.set(0, 0, 0);
    view(dt);
    if (Math.abs(L.y - p.pos.y) < 0.01 && Math.hypot(L.x - p.pos.x, L.z - p.pos.z) < 0.02) finish();
  }
  function grace(dt) {
    if (S.protect <= 0) return;
    S.protect -= dt;
    if (!walk) p.invulnerable = true;
    if (S.protect <= 0 && !walk) p.invulnerable = false; // spawn protection (modes) is re-armed by the modes themselves
  }
  const step = (dt) => {
    if (!walk && !p.alive && (S.on || S.landing)) { S.on = false; S.landing = null; p.flying = false; cam.far = S.far0; cam.near = S.near0; cam.updateProjectionMatrix(); drawBadge(dt); return false; }
    if (S.on) { S.frames++; fly(dt); return true; }
    if (S.landing) { descend(dt); return true; }
    return false;
  };

  // hook: the shooter moves the player in player.update; walk mode does it in game.update
  if (walk) {
    const orig = G.game.update.bind(G.game);
    G.game.update = (dt) => { if (!step(dt)) orig(dt); if (!S.on && !S.landing && badge.style.display !== 'none') drawBadge(dt); };
  } else {
    const orig = p.update.bind(p);
    p.update = (dt) => { if (!step(dt)) { orig(dt); grace(dt); } if (!S.on && !S.landing && badge.style.display !== 'none') drawBadge(dt); };
  }

  const api = {
    get on() { return S.on; },
    get landing() { return !!S.landing; },
    toggle, set(on) { (on ? start : stop)(); },
    state: () => ({ on: S.on, landing: S.landing && { ...S.landing }, speed: base(), pos: p.pos.toArray().map((v) => +v.toFixed(2)), ground: +groundY(p.pos.x, p.pos.z).toFixed(2), far: cam.far, near: cam.near, keys: [...keys], frames: S.frames, vel: vel.toArray().map((v) => +v.toFixed(2)) }),
    findLanding: (x, y, z) => landing(x, y, z),
    /** start flying at (x, y feet, z) facing yaw/pitch, at a brisk base speed (aerial viewpoints in the T menu) */
    flyTo(x, y, z, yaw = p.yaw, pitch = p.pitch) {
      start();
      p.pos.set(x, y, z); vel.set(0, 0, 0); if (p.vel) p.vel.set(0, 0, 0);
      p.yaw = yaw; p.pitch = Math.max(-1.55, Math.min(1.55, pitch));
      S.si = Math.max(S.si, 8); S.show = 1.6;
      view(0);
    },
    /** end a flight on the spot without the landing glide (the caller places the player, e.g. ground fast travel) */
    cancel() {
      if (!S.on && !S.landing) return;
      S.on = false; S.landing = null; S.wBoost = false; vel.set(0, 0, 0);
      p.flying = false; p.onGround = true;
      cam.far = S.far0; cam.near = S.near0; cam.updateProjectionMatrix();
      S.protect = 1.0;
      G.events && G.events.emit && G.events.emit('player:fly', { on: false });
      drawBadge(0);
    },
  };
  G.fly = api;
  if (typeof window !== 'undefined') window.__fly = api;
  return api;
}
