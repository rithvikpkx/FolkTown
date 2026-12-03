// Live HUD minimap: a rotating radar (look direction always up) and an expanded north-up tactical map of the campus.
// Static layer: one 1024x1024 offscreen canvas baked lazily from G.level.campus.zone (roads, walkways and plazas, water,
// OSM massing footprints, hotspot buildings in old gold). Per frame: the bake is blitted rotated around the player,
// then arena ring, bots, player chevron + FOV wedge, upright landmark labels and a rotating N badge are drawn on top.
// [M] cycles 140 m radar -> 340 m radar -> expanded 460x460 map -> 140 m. Pure canvas 2D: testable with a mock ctx.
// On real pages createMinimap returns the 3D minimap (minimap3d.js) instead; this one is the fallback (?minimap=2d).
import { createMinimap3D } from './minimap3d.js';

export const MINIMAP_MODES = [
  { id: 'radar', range: 140, size: 176, label: '140 M' },
  { id: 'wide', range: 340, size: 176, label: '340 M' },
  { id: 'map', range: 0, size: 460, label: 'TACTICAL MAP' },
];
export const BAKE_SIZE = 1024;
export const COLORS = {
  bg: '#121314', road: '#2a2d32', walk: '#444039', water: '#284b63', parking: '#2f2d29', field: '#1b2219',
  mass: '#59534a', massEdge: '#3d3933', gold: '#cfb991', goldHot: '#e6d2a8', obsidian: '#0a0908',
  friend: '#5aa9ff', hostile: '#ff5a4a',
};
// viewpoint / hotspot id -> short map label
export const SHORT = {
  belltower: 'BELL', walc: 'WALC', 'engineering-fountain': 'FNTN', 'memorial-mall': 'MALL', union: 'PMU', stewart: 'STEW',
  hicks: 'HICK', 'loeb-fountain': 'LOEB', math: 'MATH', cl50: 'CL50', recitation: 'REC', lawson: 'LAWS', armory: 'ARMY',
  honors: 'HONR', hagle: 'HAGL', bechtel: 'BECH', bcc: 'BCC', krach: 'KRCH', windsor: 'WIND', wiley: 'WILY', tss: 'TSS',
  cordova: 'CORD', 'cary-quad': 'CARY', mackey: 'MACK', 'stadium-mall': 'STAD', slayter: 'SLAY', 'third-west': '3&W',
  elliott: 'ELLT', bellTower: 'BELL', fountain: 'FNTN',
};
const ROAD_W = { primary: 14, primary_link: 9, secondary: 12, tertiary: 10, tertiary_link: 8, residential: 8, unclassified: 7, service: 5, pedestrian: 6, track: 3 };
const FOV = (75 * Math.PI) / 180;

export const shortLabel = (id, label) => SHORT[id] || String(label || id || '').replace(/[^A-Za-z0-9&]/g, '').slice(0, 4).toUpperCase();

/** labels for the map: [{ id, short, label, x, z }] from the hifi viewpoints (building centres), else zone landmarks */
export function mapLabels(level) {
  const out = [];
  const vp = level && level.hifi && level.hifi.viewpoints && level.hifi.viewpoints.list;
  if (Array.isArray(vp))
    for (const v of vp) {
      if (!v || /^props-/.test(v.id || '')) continue;
      const c = Array.isArray(v.c) ? v.c : [v.x, v.z];
      if (!isFinite(c[0]) || !isFinite(c[1])) continue;
      out.push({ id: v.id, short: shortLabel(v.id, v.label), label: v.label || v.id, x: +c[0], z: +c[1] });
    }
  if (!out.length) {
    const zone = zoneOf(level), lm = zone && zone.landmarks;
    if (lm) for (const k in lm) if (lm[k] && isFinite(lm[k].x)) out.push({ id: k, short: shortLabel(k), label: k, x: +lm[k].x, z: +lm[k].z });
  }
  return out;
}

function zoneOf(level) {
  const c = level && level.campus;
  return (c && (c.zone || (c.bounds ? c : null))) || null;
}

/** bake the static layer; returns { canvas, cx, cz, s } (bake px per metre) or null when the level has no campus zone */
export function bakeStatic(level, mk) {
  const zone = zoneOf(level);
  const b = zone && (zone.bounds || (level.campus && level.campus.bounds));
  if (!b || !isFinite(b.minX) || !isFinite(b.maxX)) return null;
  const N = BAKE_SIZE, w = b.maxX - b.minX, h = b.maxZ - b.minZ;
  const s = N / Math.max(w, h, 1), cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
  const canvas = mk(N, N), g = canvas.getContext('2d');
  if (!g) return null;
  const X = (x) => (x - cx) * s + N / 2, Z = (z) => (z - cz) * s + N / 2;
  const poly = (pts, flat) => {
    g.beginPath();
    if (flat) for (let i = 0; i < pts.length; i += 2) i ? g.lineTo(X(pts[i]), Z(pts[i + 1])) : g.moveTo(X(pts[i]), Z(pts[i + 1]));
    else pts.forEach((p, i) => (i ? g.lineTo(X(p[0]), Z(p[1])) : g.moveTo(X(p[0]), Z(p[1]))));
    g.closePath();
  };
  g.fillStyle = COLORS.bg;
  g.fillRect(0, 0, N, N);
  for (const f of zone.fields || []) if (f.poly && f.poly.length > 2) { poly(f.poly); g.fillStyle = COLORS.field; g.fill(); }
  for (const a of zone.areas || []) {
    if (!a.poly || a.poly.length < 3) continue;
    poly(a.poly);
    g.fillStyle = a.kind === 'water' ? COLORS.water : a.kind === 'parking' ? COLORS.parking : COLORS.walk;
    g.fill();
  }
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const paths = zone.paths || [];
  // walkways under roads
  for (const pass of [0, 1])
    for (const p of paths) {
      if (!p.points || p.points.length < 2) continue;
      const road = p.kind === 'road' || p.kind === 'other';
      if ((pass === 1) !== road) continue;
      g.beginPath();
      p.points.forEach((q, i) => (i ? g.lineTo(X(q[0]), Z(q[1])) : g.moveTo(X(q[0]), Z(q[1]))));
      g.strokeStyle = road ? COLORS.road : COLORS.walk;
      g.lineWidth = Math.max(road ? 1.2 : 0.7, (road ? ROAD_W[p.hw] || 6 : 2.6) * s);
      g.stroke();
    }
  const water = (zone.areas || []).filter((a) => a.kind === 'water');
  for (const a of water) if (a.poly && a.poly.length > 2) { poly(a.poly); g.fillStyle = COLORS.water; g.fill(); }
  // OSM massing
  g.lineWidth = 0.6;
  for (const c of zone.colliders || []) {
    if (!c.poly || c.poly.length < 3) continue;
    poly(c.poly);
    g.fillStyle = COLORS.mass;
    g.fill();
    g.strokeStyle = COLORS.massEdge;
    g.stroke();
  }
  // hotspot buildings (the modelled landmarks) in old gold
  const hot = level.hifi && level.hifi.hot && level.hifi.hot.list;
  let gold = 0;
  if (Array.isArray(hot))
    for (const l of hot) {
      if (/^props-/.test(l.name || '')) continue;
      for (const so of l.solids || []) {
        if (!so.poly || so.poly.length < 3) continue;
        poly(so.poly);
        g.fillStyle = 'rgba(207,185,145,0.82)';
        g.fill();
        g.strokeStyle = COLORS.goldHot;
        g.lineWidth = 0.8;
        g.stroke();
        gold++;
      }
    }
  if (!gold) {
    // no hotspot solids (plain campus level): ring the landmarks instead
    for (const l of mapLabels(level)) {
      g.beginPath();
      g.arc(X(l.x), Z(l.z), Math.max(3, 14 * s), 0, Math.PI * 2);
      g.fillStyle = 'rgba(207,185,145,0.55)';
      g.fill();
    }
  }
  return { canvas, cx, cz, s, bounds: b, gold };
}

export function createMinimap(G, opts = {}) {
  const hasDom = typeof document !== 'undefined';
  // 3D minimap (minimap3d.js) on real pages with WebGL; this 2D canvas map stays as the fallback (?minimap=2d) and for tests
  if (hasDom && !opts.createCanvas && opts.mount !== false && !opts.flat) {
    let want = true;
    try { want = new URLSearchParams(location.search).get('minimap') !== '2d'; } catch { /* */ }
    if (want) {
      try { return createMinimap3D(G, opts); } catch (e) { console.warn('[minimap] 3D minimap unavailable, using 2D', e); }
    }
  }
  const mk = opts.createCanvas || ((w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; });
  const dpr = opts.dpr || Math.min(2, (typeof devicePixelRatio !== 'undefined' && devicePixelRatio) || 1);
  let mode = 0, visible = true, bake = null, bakeFor = undefined, labels = [], frame = 0;
  const canvas = mk(MINIMAP_MODES[0].size * dpr, MINIMAP_MODES[0].size * dpr);
  const ctx = canvas.getContext('2d');
  let el = null, tag = null;
  if (hasDom && opts.mount !== false && !opts.createCanvas) {
    el = document.createElement('div');
    el.className = 'h-map';
    el.setAttribute('aria-hidden', 'true');
    tag = document.createElement('div');
    tag.className = 'h-map-k';
    canvas.className = 'h-map-c';
    el.append(canvas, tag);
    if (opts.root) opts.root.appendChild(el);
  }

  function size() { return MINIMAP_MODES[mode].size; }
  function applyMode() {
    const S = size();
    canvas.width = S * dpr;
    canvas.height = S * dpr;
    if (el) {
      el.dataset.mode = MINIMAP_MODES[mode].id;
      el.classList.toggle('big', MINIMAP_MODES[mode].id === 'map');
      canvas.style.width = canvas.style.height = S + 'px';
    }
    if (tag) tag.innerHTML = MINIMAP_MODES[mode].id === 'map' ? '<b>West Lafayette</b> · Tactical map · <kbd>M</kbd>' : `${MINIMAP_MODES[mode].label} · <kbd>M</kbd>`;
    frame = 0;
  }

  function ensureBake() {
    const level = G.level || null;
    if (level === bakeFor) return;
    bakeFor = level;
    bake = null;
    labels = [];
    if (!level) return;
    try {
      bake = bakeStatic(level, mk);
      labels = mapLabels(level);
    } catch (e) {
      console.warn('[minimap] bake failed', e);
      bake = null;
    }
  }

  function arena() {
    const a = G.level && G.level.hifi && G.level.hifi.arena && G.level.hifi.arena.current;
    return a && isFinite(a.x) ? { x: +a.x, z: +a.z, r: +a.radius || 110, label: a.label || a.id || '' } : null;
  }

  function sideOf(e) {
    if (G.net && e && e.side) return e.side; // net: online dots carry their side (net/match-ui.js)
    const st = G.modes && G.modes.state;
    if (e && e.bot && st && st.id === 'tdm' && st.player && e.bot.team === st.player.team) return 'friend';
    return 'hostile';
  }

  function dot(x, y, r, color, ring) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    if (ring) { ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(10,9,8,0.85)'; ctx.stroke(); }
  }

  function chevron(x, y, rot, sc = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.moveTo(0, -8 * sc);
    ctx.lineTo(6 * sc, 6 * sc);
    ctx.lineTo(0, 3 * sc);
    ctx.lineTo(-6 * sc, 6 * sc);
    ctx.closePath();
    ctx.fillStyle = COLORS.goldHot;
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = COLORS.obsidian;
    ctx.stroke();
    ctx.restore();
  }

  function label(text, x, y, px, color) {
    ctx.font = `700 ${px}px "Saira Condensed", "Arial Narrow", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(10,9,8,0.9)';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }

  function drawRadar(range) {
    const S = size(), half = S / 2, R = half - 3, ppm = R / range;
    const P = G.player || {}, p = P.pos || { x: 0, z: 0 }, yaw = +P.yaw || 0;
    const c = Math.cos(yaw), sn = Math.sin(yaw);
    const toS = (x, z) => { const dx = x - p.x, dz = z - p.z; return [half + (dx * c - dz * sn) * ppm, half + (dx * sn + dz * c) * ppm]; };
    ctx.save();
    ctx.beginPath();
    ctx.arc(half, half, R, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, S, S);
    if (bake) {
      ctx.save();
      ctx.translate(half, half);
      ctx.rotate(yaw);
      const k = ppm / bake.s;
      ctx.scale(k, k);
      ctx.translate(-((p.x - bake.cx) * bake.s + BAKE_SIZE / 2), -((p.z - bake.cz) * bake.s + BAKE_SIZE / 2));
      ctx.globalAlpha = 0.95;
      ctx.drawImage(bake.canvas, 0, 0);
      ctx.restore();
      ctx.globalAlpha = 1;
    }
    // range rings
    ctx.strokeStyle = 'rgba(207,185,145,0.12)';
    ctx.lineWidth = 1;
    for (const f of [0.5]) { ctx.beginPath(); ctx.arc(half, half, R * f, 0, Math.PI * 2); ctx.stroke(); }
    // FOV wedge
    ctx.beginPath();
    ctx.moveTo(half, half);
    ctx.arc(half, half, R, -Math.PI / 2 - FOV / 2, -Math.PI / 2 + FOV / 2);
    ctx.closePath();
    ctx.fillStyle = 'rgba(230,210,168,0.13)';
    ctx.fill();
    // arena
    const a = arena();
    if (a) {
      const [ax, ay] = toS(a.x, a.z);
      ctx.beginPath();
      ctx.arc(ax, ay, a.r * ppm, 0, Math.PI * 2);
      ctx.setLineDash && ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(230,210,168,0.7)';
      ctx.stroke();
      ctx.setLineDash && ctx.setLineDash([]);
    }
    // labels (upright)
    for (const l of labels) {
      const [lx, ly] = toS(l.x, l.z);
      if ((lx - half) ** 2 + (ly - half) ** 2 > (R - 8) ** 2) continue;
      label(l.short, lx, ly, range > 200 ? 9 : 10, COLORS.goldHot);
    }
    // bots
    const list = G.net ? (G.netMatch && G.netMatch.dots && G.netMatch.dots()) || [] : (G.enemies && G.enemies.list) || []; // net: online dots from net/match-ui.js
    let drawn = 0;
    for (const e of list) {
      if (!e || !e.alive || !e.pos) continue;
      let [ex, ey] = toS(e.pos.x, e.pos.z);
      const d = Math.hypot(ex - half, ey - half);
      const side = sideOf(e);
      if (d > R - 4) {
        if (d > (R - 4) * 1.6 && side === 'hostile') continue;
        ex = half + ((ex - half) * (R - 5)) / d;
        ey = half + ((ey - half) * (R - 5)) / d;
        ctx.globalAlpha = 0.55;
        dot(ex, ey, 2.5, side === 'friend' ? COLORS.friend : COLORS.hostile, false);
        ctx.globalAlpha = 1;
        continue;
      }
      dot(ex, ey, e.type === 'gull' ? 3 : 3.6, side === 'friend' ? COLORS.friend : COLORS.hostile, true);
      drawn++;
    }
    chevron(half, half, 0, 1);
    ctx.restore();
    // bezel
    ctx.beginPath();
    ctx.arc(half, half, R, 0, Math.PI * 2);
    ctx.lineWidth = 2;
    ctx.strokeStyle = COLORS.gold;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(half, half, R + 1.5, 0, Math.PI * 2);
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(10,9,8,0.9)';
    ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const t = yaw + (i * Math.PI) / 6, ix = Math.sin(t), iy = -Math.cos(t), r0 = R - (i % 3 === 0 ? 7 : 4);
      ctx.beginPath();
      ctx.moveTo(half + ix * r0, half + iy * r0);
      ctx.lineTo(half + ix * R, half + iy * R);
      ctx.lineWidth = i % 3 === 0 ? 1.6 : 1;
      ctx.strokeStyle = 'rgba(207,185,145,0.7)';
      ctx.stroke();
    }
    // rotating N badge (world north = -z)
    const nx = half + Math.sin(yaw) * (R - 13), ny = half - Math.cos(yaw) * (R - 13);
    dot(nx, ny, 8, COLORS.obsidian, false);
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = COLORS.gold;
    ctx.stroke();
    label('N', nx, ny + 0.5, 11, COLORS.goldHot);
    return drawn;
  }

  function drawMap() {
    const S = size();
    ctx.fillStyle = COLORS.obsidian;
    ctx.fillRect(0, 0, S, S);
    const pad = 10, M = S - pad * 2;
    let toS;
    if (bake) {
      ctx.globalAlpha = 0.97;
      ctx.drawImage(bake.canvas, pad, pad, M, M);
      ctx.globalAlpha = 1;
      const k = (bake.s * M) / BAKE_SIZE;
      toS = (x, z) => [pad + M / 2 + (x - bake.cx) * k, pad + M / 2 + (z - bake.cz) * k];
    } else {
      const P = (G.player && G.player.pos) || { x: 0, z: 0 }, k = M / 400;
      toS = (x, z) => [pad + M / 2 + (x - P.x) * k, pad + M / 2 + (z - P.z) * k];
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(pad, pad, M, M);
    }
    const ppm = bake ? (bake.s * M) / BAKE_SIZE : M / 400;
    // grid
    ctx.strokeStyle = 'rgba(207,185,145,0.07)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 8; i++) {
      const t = pad + (M * i) / 8;
      ctx.beginPath(); ctx.moveTo(t, pad); ctx.lineTo(t, pad + M); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(pad, t); ctx.lineTo(pad + M, t); ctx.stroke();
    }
    const a = arena();
    if (a) {
      const [ax, ay] = toS(a.x, a.z);
      ctx.beginPath();
      ctx.arc(ax, ay, a.r * ppm, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(207,185,145,0.08)';
      ctx.fill();
      ctx.setLineDash && ctx.setLineDash([6, 4]);
      ctx.lineWidth = 2;
      ctx.strokeStyle = COLORS.goldHot;
      ctx.stroke();
      ctx.setLineDash && ctx.setLineDash([]);
      if (a.label) label(String(a.label).toUpperCase(), ax, ay - a.r * ppm - 8, 10, COLORS.goldHot);
    }
    for (const l of labels) {
      const [lx, ly] = toS(l.x, l.z);
      if (lx < pad || ly < pad || lx > pad + M || ly > pad + M) continue;
      label(l.short, lx, ly, 10, COLORS.goldHot);
    }
    const list = G.net ? (G.netMatch && G.netMatch.dots && G.netMatch.dots()) || [] : (G.enemies && G.enemies.list) || []; // net: online dots from net/match-ui.js
    for (const e of list) {
      if (!e || !e.alive || !e.pos) continue;
      const [ex, ey] = toS(e.pos.x, e.pos.z);
      dot(ex, ey, 3, sideOf(e) === 'friend' ? COLORS.friend : COLORS.hostile, true);
    }
    const P = G.player || {}, p = P.pos || { x: 0, z: 0 };
    const [px, py] = toS(p.x, p.z);
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.arc(px, py, 26, -Math.PI / 2 - FOV / 2 - (+P.yaw || 0), -Math.PI / 2 + FOV / 2 - (+P.yaw || 0));
    ctx.closePath();
    ctx.fillStyle = 'rgba(230,210,168,0.18)';
    ctx.fill();
    chevron(px, py, -(+P.yaw || 0), 1.15);
    // frame + north arrow
    ctx.lineWidth = 2;
    ctx.strokeStyle = COLORS.gold;
    ctx.strokeRect(pad - 1, pad - 1, M + 2, M + 2);
    label('N', S - pad - 14, pad + 14, 13, COLORS.goldHot);
    ctx.beginPath();
    ctx.moveTo(S - pad - 14, pad + 2);
    ctx.lineTo(S - pad - 18, pad + 7);
    ctx.lineTo(S - pad - 10, pad + 7);
    ctx.closePath();
    ctx.fillStyle = COLORS.goldHot;
    ctx.fill();
    // scale bar: 100 m
    const bar = 100 * ppm;
    ctx.fillStyle = COLORS.goldHot;
    ctx.fillRect(pad + 10, S - pad - 12, bar, 2);
    label('100 M', pad + 10 + bar / 2, S - pad - 22, 9, COLORS.goldHot);
  }

  const api = {
    canvas,
    get el() { return el; },
    get mode() { return MINIMAP_MODES[mode].id; },
    get range() { return MINIMAP_MODES[mode].range; },
    get baked() { return bake; },
    get labels() { return labels; },
    cycle() { mode = (mode + 1) % MINIMAP_MODES.length; applyMode(); api.update(0, true); return MINIMAP_MODES[mode].id; },
    setMode(id) { const i = MINIMAP_MODES.findIndex((m) => m.id === id); if (i >= 0 && i !== mode) { mode = i; applyMode(); } },
    setVisible(v) { visible = !!v; if (el) el.classList.toggle('off', !visible); },
    get visible() { return visible; },
    update(dt, force) {
      if (!ctx || (!visible && !force)) return false;
      ensureBake();
      frame++;
      const m = MINIMAP_MODES[mode];
      if (m.id === 'map' && !force && frame % 3 !== 1) return false; // the big map redraws at ~20 Hz
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, m.size, m.size);
      if (m.id === 'map') drawMap();
      else drawRadar(m.range);
      return true;
    },
    rebake() { bakeFor = undefined; ensureBake(); return bake; },
  };
  applyMode();
  return api;
}
