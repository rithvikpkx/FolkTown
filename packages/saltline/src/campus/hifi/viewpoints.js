// Viewpoints and fast travel for the high-fidelity map (shooter and ?walk=1).
// viewpoints.json (tools/hifi-viewpoints.py) has one eye-level spot per expected hotspot id: { label, c:[cx,cz] (building
// centre), x, z (where to stand), yaw (facing the building; forward = (-sin yaw, 0, -cos yaw)), d (distance) }.
// Resolve order per id: the module's own `view` {x,z,yaw} -> the table spot if walkable -> an automatic search around the
// built group (16 directions at ~1.1x its radius, walkable, line of sight). Ids whose module is missing or failed still
// travel (to the table spot, building in massing); the menu shows each id's status.
// Keys: T opens the menu (campus/alt/travel-menu.js: grouped by category, type to search, arrows + Enter or click, Esc
// closes; also lists context places without a hero module and aerial overviews in fly mode), [ and ] cycle the built hotspots.
// URL: ?at=<id> starts there. Console: __travel(id), __viewpoints.
import { Vector3 } from 'three';
import TABLE from './viewpoints.json';
import { installTravelMenu, labelFor, resolveAerials, resolvePlaces, flyAerial, aerialOf } from '../alt/travel-menu.js';

const param = (k) => (typeof location !== 'undefined' ? new URLSearchParams(location.search).get(k) : null);
const yawTo = (x, z, cx, cz) => Math.atan2(-(cx - x), -(cz - z));

export const VIEW_IDS = Object.keys(TABLE);

/** resolve every viewpoint: [{ id, label, x, z, yaw, status: 'built'|'massing'|'failed', c }] */
export function resolveViewpoints(G, hot, nav) {
  const walkable = (x, z) => !nav || nav.isWalkable(x, z);
  const gy = (x, z) => (G.terrain ? G.terrain.heightAt(x, z) : 0);
  const los = (x, z, cx, cz) => { try { return !G.physics?.lineOfSight || G.physics.lineOfSight(new Vector3(x, gy(x, z) + 1.7, z), new Vector3(cx, gy(cx, cz) + 4, cz)); } catch { return true; } };
  const byName = new Map(hot.list.map((l) => [l.name, l]));
  const ids = [...VIEW_IDS, ...hot.list.map((l) => l.name).filter((n) => !TABLE[n])]; // unknown new modules get an entry too
  const out = ids.map((id) => {
    const T = TABLE[id], l = byName.get(id) || hot.list.find((h) => h.id === id);
    const status = l ? 'built' : hot.failed.includes(id) ? 'failed' : 'massing';
    const c = T ? T.c : [l.centre.x, l.centre.z];
    const label = T ? T.label : id;
    if (l && l.view && isFinite(l.view.x) && isFinite(l.view.z)) return { id, label, status, c, x: +l.view.x, z: +l.view.z, yaw: isFinite(l.view.yaw) ? +l.view.yaw : yawTo(l.view.x, l.view.z, c[0], c[1]) };
    if (T && walkable(T.x, T.z)) return { id, label, status, c, x: T.x, z: T.z, yaw: T.yaw };
    // automatic: ring around the group (or the table centre), first walkable spot with line of sight, then any walkable
    const cx = l ? l.centre.x : c[0], cz = l ? l.centre.z : c[1], R0 = Math.max(25, 1.1 * (l ? l.radius : 40));
    let any = null;
    for (const r of [R0, R0 * 1.3, R0 * 0.8, R0 * 1.7]) for (let k = 0; k < 16; k++) {
      const a = Math.PI / 2 + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * (Math.PI / 8), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; // start south (+z)
      if (!walkable(x, z)) continue;
      const v = { id, label, status, c: [cx, cz], x, z, yaw: yawTo(x, z, cx, cz) };
      if (los(x, z, cx, cz)) return v;
      any = any || v;
    }
    if (any) return any;
    return { id, label, status, c: [cx, cz], x: T ? T.x : cx, z: T ? T.z + 30 : cz + 30, yaw: T ? T.yaw : 0 };
  });
  // modules the table does not know: their own view.label / view.category, else the zone building name under them
  for (const v of out) {
    const l = byName.get(v.id), lv = l && l.view;
    if (lv && lv.label) v.label = String(lv.label); else if (!TABLE[v.id]) v.label = labelFor(G, v);
    if (lv && lv.category) v.cat = String(lv.category);
    v.r = l && isFinite(l.radius) ? l.radius : 40;
  }
  return out;
}

/**
 * Install fast travel. opts.walk: walk-mode player (pos/yaw/pitch/vel fields) instead of the shooter's reset().
 * Returns { list, start(id), travel(id) }; when ?at=<id> is set, list.start is that viewpoint ({pos-ish x,z,yaw}).
 */
export function installViewpoints(G, hot, nav, { walk = false, onTravel, zone = null } = {}) {
  const list = resolveViewpoints(G, hot, nav);
  // T menu extras (campus/alt/travel-menu.js): context places without a hero module, aerial overviews (fly mode)
  let places = null, aerials = null;
  const extras = () => {
    if (!places) { try { places = resolvePlaces(G, zone || (G.level && G.level.campus && (G.level.campus.zone || G.level.campus)), nav, list); } catch (e) { console.warn('[viewpoints] places', e); places = []; } }
    if (!aerials) { try { aerials = resolveAerials(G); } catch (e) { console.warn('[viewpoints] aerials', e); aerials = []; } }
    return [...aerials, ...places];
  };
  const find = (id) => list.find((v) => v.id === id) || extras().find((v) => v.id === id);
  const cycle = list.filter((v) => v.status === 'built');
  const ring = cycle.length ? cycle : list;
  let idx = -1;

  const toast = (txt) => {
    if (G.hud && G.hud.message && !walk) { try { G.hud.message(txt, 3); return; } catch { /* fall through */ } }
    let el = document.getElementById('ft-travel-toast');
    if (!el) {
      el = Object.assign(document.createElement('div'), { id: 'ft-travel-toast' });
      el.style.cssText = 'position:fixed;left:50%;top:14%;transform:translateX(-50%);z-index:95;padding:7px 16px;border-radius:4px;background:rgba(0,0,0,.6);color:#f2eee4;font:14px system-ui,sans-serif;pointer-events:none;transition:opacity .6s';
      document.body.appendChild(el);
    }
    el.textContent = txt; el.style.opacity = 1;
    clearTimeout(el._t); el._t = setTimeout(() => (el.style.opacity = 0), 2600);
  };

  function travel(id, quiet = false, opts = {}) {
    if (G.net) { if (!quiet) toast('Fast travel is unavailable online'); return false; } // net: the server places players
    let v = find(id);
    if (!v) { console.warn('[viewpoints] unknown id', id); return false; }
    const p = G.player;
    if (opts.aerial && !v.aerial && G.fly && G.fly.flyTo) v = aerialOf(G, v); // aerial view of a place (menu while flying)
    if (v.aerial) {
      if (!flyAerial(G, v)) { console.warn('[viewpoints] aerial needs fly mode (campus/alt/fly.js)'); return false; }
      try { onTravel && onTravel(v.x, v.z, v); } catch (e) { console.warn('[viewpoints] onTravel', e); }
      if (!quiet) toast(`${v.label} (aerial view: fly mode, Y to land)`);
      return true;
    }
    if (G.fly && (G.fly.on || G.fly.landing) && G.fly.cancel) G.fly.cancel(); // ground travel ends a flight
    if (p) {
      if (walk || !p.reset) {
        p.pos.set(v.x, G.terrain ? G.terrain.heightAt(v.x, v.z) : 0, v.z); p.yaw = v.yaw; p.pitch = 0; p.vel && p.vel.set(0, 0, 0);
      } else {
        const h = p.health, alive = p.alive;
        p.reset({ pos: p.pos.clone().set(v.x, G.terrain ? G.terrain.heightAt(v.x, v.z) : 0, v.z), yaw: v.yaw });
        if (alive && isFinite(h)) p.health = h;
      }
    }
    idx = ring.indexOf(v);
    try { onTravel && onTravel(v.x, v.z, v); } catch (e) { console.warn('[viewpoints] onTravel', e); }
    if (!quiet) toast(`${v.label}${v.status === 'built' ? '' : v.status === 'failed' ? '  (module failed: massing)' : v.status === 'context' ? '  (context massing, no hero module yet)' : '  (massing)'}`);
    return true;
  }

  // ---- menu (campus/alt/travel-menu.js): grouped, searchable, status per hotspot, places + aerials ----
  const menu = installTravelMenu(G, { getEntries: () => [...list, ...extras()], travel, getCurrent: () => (idx >= 0 && ring[idx] ? ring[idx].id : null) });
  const { open, close } = menu;
  const onKey = (e) => {
    if (e.type !== 'keydown' || e.repeat || menu.isOpen()) return;
    const t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    // net: the travel menu leaves T alone online (campus/alt/travel-menu.js), so it lands here with [ and ]
    if (G.net && (e.code === 'KeyT' || e.code === 'BracketRight' || e.code === 'BracketLeft')) { e.preventDefault(); e.stopImmediatePropagation(); toast('Fast travel is unavailable online'); return; } // net:
    if (e.code === 'BracketRight' || e.code === 'BracketLeft') {
      e.preventDefault(); e.stopImmediatePropagation();
      idx = (idx + (e.code === 'BracketRight' ? 1 : -1) + ring.length) % ring.length;
      travel(ring[idx].id);
    }
  };
  if (typeof window !== 'undefined') window.addEventListener('keydown', onKey, true);

  const api = { list, travel, open, close, menu, get places() { extras(); return places; }, get aerials() { extras(); return aerials; }, start: null };
  const at = param('at');
  if (at) { const v = find(at); if (v) api.start = v; else console.warn('[viewpoints] ?at=', at, 'unknown; ids:', list.map((q) => q.id).join(',')); }
  if (typeof window !== 'undefined') { window.__travel = travel; window.__viewpoints = list; }
  return api;
}
