// Viewpoints and fast travel for the high-fidelity map (shooter and ?walk=1).
// viewpoints.json (tools/hifi-viewpoints.py) has one eye-level spot per expected hotspot id: { label, c:[cx,cz] (building
// centre), x, z (where to stand), yaw (facing the building; forward = (-sin yaw, 0, -cos yaw)), d (distance) }.
// Resolve order per id: the module's own `view` {x,z,yaw} -> the table spot if walkable -> an automatic search around the
// built group (16 directions at ~1.1x its radius, walkable, line of sight). Ids whose module is missing or failed still
// travel (to the table spot, building in massing); the menu shows each id's status.
// Keys: T opens the menu (arrows/W/S + Enter, click, Esc/T closes), [ and ] cycle through the built hotspots.
// URL: ?at=<id> starts there. Console: __travel(id), __viewpoints.
import { Vector3 } from 'three';
import TABLE from './viewpoints.json';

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
  return ids.map((id) => {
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
}

/**
 * Install fast travel. opts.walk: walk-mode player (pos/yaw/pitch/vel fields) instead of the shooter's reset().
 * Returns { list, start(id), travel(id) }; when ?at=<id> is set, list.start is that viewpoint ({pos-ish x,z,yaw}).
 */
export function installViewpoints(G, hot, nav, { walk = false, onTravel } = {}) {
  const list = resolveViewpoints(G, hot, nav);
  const find = (id) => list.find((v) => v.id === id);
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

  function travel(id, quiet = false) {
    if (G.net) { if (!quiet) toast('Fast travel is unavailable online'); return false; } // net: the server places players
    const v = find(id);
    if (!v) { console.warn('[viewpoints] unknown id', id); return false; }
    const p = G.player;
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
    if (!quiet) toast(`${v.label}${v.status === 'built' ? '' : v.status === 'failed' ? '  (module failed: massing)' : '  (massing)'}`);
    return true;
  }

  // ---- menu ----
  let menu = null, sel = 0;
  const render = () => {
    menu.innerHTML = `<div style="font:700 15px system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase;margin:0 0 8px">Fast travel</div>` +
      list.map((v, i) => `<div data-i="${i}" style="padding:2px 8px;cursor:pointer;border-radius:3px;${i === sel ? 'background:#c8a85a;color:#111;' : ''}${v.status === 'built' ? '' : 'opacity:.6;'}">${v.label}<span style="float:right;margin-left:18px;font-size:11px;opacity:.75">${v.status}</span></div>`).join('') +
      `<div style="margin-top:8px;font-size:11px;opacity:.6">↑/↓ or W/S · Enter travel · Esc close · [ ] cycle</div>`;
    menu.children[sel + 1]?.scrollIntoView?.({ block: 'nearest' });
  };
  const open = () => {
    if (!menu) {
      menu = document.createElement('div'); menu.id = 'ft-travel-menu';
      menu.style.cssText = 'position:fixed;right:18px;top:50%;transform:translateY(-50%);z-index:96;min-width:280px;max-height:82vh;overflow:auto;padding:12px 14px;background:rgba(14,15,16,.92);border:1px solid rgba(232,228,218,.25);color:#e8e4da;font:13px/1.45 system-ui,sans-serif';
      menu.addEventListener('mousedown', (e) => { e.stopPropagation(); const d = e.target.closest('[data-i]'); if (d) { close(); travel(list[+d.dataset.i].id); } });
      document.body.appendChild(menu);
    }
    sel = Math.max(0, idx >= 0 ? list.indexOf(ring[idx]) : 0);
    render(); menu.hidden = false;
    try { document.exitPointerLock && document.exitPointerLock(); } catch { /* */ }
  };
  const close = () => { if (menu) menu.hidden = true; };
  const isOpen = () => menu && !menu.hidden;

  const onKey = (e) => {
    if (e.repeat && !isOpen()) return;
    const t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    if (isOpen()) {
      const stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
      if (e.code === 'ArrowDown' || e.code === 'KeyS') { stop(); sel = (sel + 1) % list.length; render(); }
      else if (e.code === 'ArrowUp' || e.code === 'KeyW') { stop(); sel = (sel - 1 + list.length) % list.length; render(); }
      else if (e.code === 'Enter' || e.code === 'Space') { stop(); close(); travel(list[sel].id); }
      else if (e.code === 'Escape' || e.code === 'KeyT') { stop(); close(); }
      else if (e.type === 'keydown') stop(); // swallow game keys while the menu is up
      return;
    }
    if (e.type !== 'keydown') return;
    if (G.net && (e.code === 'KeyT' || e.code === 'BracketRight' || e.code === 'BracketLeft')) { e.preventDefault(); e.stopImmediatePropagation(); toast('Fast travel is unavailable online'); return; } // net:
    if (e.code === 'KeyT') { e.preventDefault(); e.stopImmediatePropagation(); open(); }
    else if (e.code === 'BracketRight' || e.code === 'BracketLeft') {
      e.preventDefault(); e.stopImmediatePropagation();
      idx = (idx + (e.code === 'BracketRight' ? 1 : -1) + ring.length) % ring.length;
      travel(ring[idx].id);
    }
  };
  if (typeof window !== 'undefined') window.addEventListener('keydown', onKey, true);

  const api = { list, travel, open, close, start: null };
  const at = param('at');
  if (at) { const v = find(at); if (v) api.start = v; else console.warn('[viewpoints] ?at=', at, 'unknown; ids:', list.map((q) => q.id).join(',')); }
  if (typeof window !== 'undefined') { window.__travel = travel; window.__viewpoints = list; }
  return api;
}
