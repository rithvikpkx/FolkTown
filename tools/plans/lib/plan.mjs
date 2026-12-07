// Purdue FMS floor-plan reader (SVG + rooms.json from reference/floorplans/<CODE>/<floor>.*, never committed).
// Returns plan geometry in METRES in the plan's own frame: px = raw x * m, pz = raw y * m. Raw FMS y is negative and grows
// down the drawing, so for a north-up drawing +pz is south, like the world's +z (registration still searches rotation and
// mirror, because many drawings are not north-up). The scale m (metres per raw unit) is the median over rooms of
// sqrt(area in rooms.json / polygon area), the same fit as polish's planscale.py.
import { existsSync, readFileSync } from 'node:fs';
import { inPoly, polyArea } from './geom.mjs';

export const PLAN_ROOT = process.env.FT_PLANS || '/Users/ojas/Coding/FolkTown/reference/floorplans';

/** tokens of an SVG path d (M L A Z only, as FMS emits) -> polylines [[x,y]..] (arcs subdivided) */
export function parsePath(d) {
  const toks = d.match(/[MLAZz]|-?\d+(?:\.\d+)?(?:e-?\d+)?/g) || [];
  const polys = [];
  let pts = [],
    cmd = null,
    i = 0;
  while (i < toks.length) {
    const t = toks[i];
    if (/^[MLAZz]$/.test(t)) {
      cmd = t;
      i++;
      if (t === 'Z' || t === 'z') {
        if (pts.length) pts.push([...pts[0]]);
        continue;
      }
      if (t === 'M' && pts.length) {
        polys.push(pts);
        pts = [];
      }
      continue;
    }
    if (cmd === 'M' || cmd === 'L') {
      pts.push([+toks[i], +toks[i + 1]]);
      i += 2;
    } else if (cmd === 'A') {
      const [rx, , , la, sw, x, y] = toks.slice(i, i + 7).map(Number);
      i += 7;
      const p0 = pts[pts.length - 1] || [x, y];
      pts.push(...arcPts(p0[0], p0[1], rx, la, sw, x, y));
    } else i++;
  }
  if (pts.length) polys.push(pts);
  return polys;
}

function arcPts(x0, y0, r, la, sw, x1, y1, n = 8) {
  const dx = x1 - x0,
    dy = y1 - y0,
    d = Math.hypot(dx, dy);
  if (!d || !r) return [[x1, y1]];
  r = Math.max(r, d / 2);
  const h = Math.sqrt(Math.max(0, r * r - (d * d) / 4)),
    mx = (x0 + x1) / 2,
    my = (y0 + y1) / 2,
    s = la !== sw ? 1 : -1;
  const cx = mx - (s * h * dy) / d,
    cy = my + (s * h * dx) / d;
  const a0 = Math.atan2(y0 - cy, x0 - cx),
    a1 = Math.atan2(y1 - cy, x1 - cx);
  let da = a1 - a0;
  if (sw && da < 0) da += 2 * Math.PI;
  if (!sw && da > 0) da -= 2 * Math.PI;
  const out = [];
  for (let k = 1; k <= n; k++)
    out.push([cx + r * Math.cos(a0 + (da * k) / n), cy + r * Math.sin(a0 + (da * k) / n)]);
  return out;
}

/** apply an SVG transform list ("translate(a, b) rotate(r,cx,cy) scale(s)", right to left) to points */
function xf(pts, tr) {
  const ops = [...(tr || '').matchAll(/(translate|rotate|scale)\(([^)]*)\)/g)].reverse();
  for (const [, op, args] of ops) {
    const a = args.trim().split(/[ ,]+/).filter(Boolean).map(Number);
    if (op === 'translate') pts = pts.map(([x, y]) => [x + a[0], y + (a[1] ?? 0)]);
    else if (op === 'scale') pts = pts.map(([x, y]) => [x * a[0], y * (a[1] ?? a[0])]);
    else {
      const r = (a[0] * Math.PI) / 180,
        cx = a[1] ?? 0,
        cy = a[2] ?? 0,
        c = Math.cos(r),
        s = Math.sin(r);
      pts = pts.map(([x, y]) => [
        cx + (x - cx) * c - (y - cy) * s,
        cy + (x - cx) * s + (y - cy) * c,
      ]);
    }
  }
  return pts;
}

/**
 * read one floor. Returns { code, floor, m, rooms: [{ num, name, use, poly, label }], layers: { wall, door, glaz, cols, flor } }
 * (all in metres, plan frame), or null when the floor's files are missing. Names/numbers stay in memory: the extractor
 * writes only geometry and coarse room types.
 */
/** plan directory for an FMS building code: <CODE>/ (early downloads) or the manifest's abbreviation dir (e.g. PRCE/) */
let MANIFEST;
export function planDir(code) {
  if (existsSync(`${PLAN_ROOT}/${code}`)) return `${PLAN_ROOT}/${code}`;
  if (MANIFEST === undefined) {
    const f = `${PLAN_ROOT}/manifest.json`;
    MANIFEST = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null;
  }
  const e = MANIFEST?.[code],
    dir = e?.floors?.[0]?.dir || e?.abbr;
  return dir ? `${PLAN_ROOT}/${dir}` : `${PLAN_ROOT}/${code}`;
}

export function readPlan(code, floor) {
  const base = `${planDir(code)}/${floor}`;
  if (!existsSync(`${base}.svg`) || !existsSync(`${base}.rooms.json`)) return null;
  const svg = readFileSync(`${base}.svg`, 'utf8');
  const meta = JSON.parse(readFileSync(`${base}.rooms.json`, 'utf8'));
  const info = new Map(
    meta.rooms.map((r) => [
      r['Room #'],
      {
        name: r['Room Name'] || '',
        use: r['Space Use'] || '',
        sf: parseFloat(String(r['Area (SF)'] || '0').replace(/,/g, '')) || 0,
      },
    ]),
  );
  const LAYER_RE = /<g xmlns:svg="http:\/\/www\.w3\.org\/2000\/svg" id="([^"]+)"/g;
  const starts = [...svg.matchAll(LAYER_RE)].map((m) => [m.index, m[1]]);
  const layer = (id) => {
    const k = starts.findIndex((s) => s[1] === id);
    if (k < 0) return '';
    return svg.slice(starts[k][0], k + 1 < starts.length ? starts[k + 1][0] : svg.length);
  };
  // <defs>: <g id="N"><path d/>...</g> referenced by <use xlink:href="#N" transform=...>
  const defs = new Map();
  const di = svg.indexOf('<defs'),
    dj = svg.indexOf('</defs>', di);
  if (di >= 0)
    for (const m of svg.slice(di, dj).matchAll(/<g id="([^"]+)">(.*?)<\/g>/gs))
      defs.set(
        m[1],
        [...m[2].matchAll(/<path d="([^"]+)"/g)].flatMap((p) => parsePath(p[1])),
      );
  const lines = (id) => {
    const body = layer(id),
      out = [];
    for (const p of body.matchAll(/<path d="([^"]+)"/g)) out.push(...parsePath(p[1]));
    for (const u of body.matchAll(/<use [^>]*xlink:href="#([^"]+)"(?: transform="([^"]*)")?/g))
      for (const pp of defs.get(u[1]) || []) out.push(xf(pp, u[2]));
    return out;
  };
  // rooms: FMS_SELECT outlines + A-AREA-IDEN labels (smallest polygon containing the label)
  const polys = [...layer('FMS_SELECT').matchAll(/<path d="([^"]+)"/g)]
    .flatMap((p) => parsePath(p[1]))
    .filter((p) => p.length > 2);
  const labs = [
    ...layer('A-AREA-IDEN').matchAll(/<text x="(-?[\d.]+)" y="(-?[\d.]+)"[^>]*>([^<]+)<\/text>/g),
  ].map((m) => ({ t: m[3].trim(), x: +m[1], y: +m[2] }));
  const areas = polys.map((p) => polyArea(p));
  const used = new Set(),
    rooms = [],
    ratios = [];
  for (const l of labs) {
    let best = -1;
    polys.forEach((p, i) => {
      if (inPoly(l.x, l.y, p) && (best < 0 || areas[i] < areas[best])) best = i;
    });
    if (best < 0) continue;
    const r = info.get(l.t) || { name: '', use: '', sf: 0 };
    used.add(best);
    rooms.push({
      num: l.t,
      name: r.name,
      use: r.use,
      poly: polys[best],
      label: [l.x, l.y],
      raw: areas[best],
    });
    if (r.sf > 0 && areas[best] > 0) ratios.push(Math.sqrt((r.sf * 0.09290304) / areas[best]));
  }
  // unlabelled outlines (shafts, chases, unassigned) keep their geometry as type 'void'
  polys.forEach((p, i) => {
    if (!used.has(i))
      rooms.push({ num: '', name: '', use: '', poly: p, label: null, raw: areas[i] });
  });
  ratios.sort((a, b) => a - b);
  const m = ratios.length ? ratios[ratios.length >> 1] : null;
  if (!m) return null;
  const M = (pts) => pts.map(([x, y]) => [x * m, y * m]);
  const L = (id) => lines(id).map(M);
  return {
    code,
    floor,
    m,
    spread: ratios.length
      ? [ratios[Math.floor(ratios.length * 0.1)], ratios[Math.floor(ratios.length * 0.9)]]
      : null,
    rooms: rooms.map((r) => ({
      ...r,
      poly: M(r.poly),
      label: r.label && [r.label[0] * m, r.label[1] * m],
      area: r.raw * m * m,
    })),
    layers: {
      wall: L('A-WALL'),
      door: L('A-DOOR'),
      glaz: L('A-GLAZ'),
      cols: L('S-COLS'),
      flor: [...L('A-FLOR'), ...L('A-FLOR-MISC')],
    },
  };
}

/** coarse room type from FICM space-use code + room name keywords (the only room attribute the layouts keep) */
export function roomType(r) {
  const n = (r.name || '').toLowerCase(),
    u = (r.use || '').toUpperCase();
  if (!r.num) return 'void';
  if (u === 'W07' || /\bstair/.test(n)) return 'stair';
  if (u === 'W02' || /\belev|\blift\b/.test(n)) return 'lift';
  if (
    /restroom|toilet|\bwomen|\bmen'?s\b|shower|locker|lactation|privacy lo/.test(n) ||
    u === 'X03' ||
    u === 'W03'
  )
    return 'restroom';
  // halls that are rooms, not corridors (rehearsal / recital halls seat rows facing a front, like a lecture room)
  if (/rehears|orchestra|\bband\b|recital|concert|choral|choir/.test(n)) return 'lecture';
  if (
    /corridor|hallway|\bhall\b(?!.*(lecture|dining))/.test(n) &&
    !/study|exhibit|assembly|banquet|ball ?room|dining|lecture/.test(n)
  )
    return 'corridor';
  if (u === 'W06') return 'corridor';
  if (/lobby|vestibule|commons|entry|entrance|foyer|waiting|reception/.test(n) || u === 'W05')
    return 'lobby';
  if (
    /mech|electric|telecom|\bbdf\b|\bidf\b|custod|janitor|utility|hvac|equip|elev equip|boiler|pump|shaft|chase/.test(
      n,
    ) ||
    /^[XY]/.test(u)
  )
    return 'service';
  if (
    /storage|closet|freezer|refrig|cold room|files|supply|copy|mail|receiving/.test(n) ||
    /^7/.test(u) ||
    u === 'W04'
  )
    return 'storage';
  // FICM 520 / 523 athletic floors and seating (courts, gyms, pools): open floor, no furniture. 525 athletic support
  // (team / meeting rooms, lounges, trainers) keeps its name-based type; locker rooms and equipment stores matched above
  if (/^52[0-3]$/.test(u) || (/\bcourts?\b|\bgym|\bpool|\barena/.test(n) && !/food court/.test(n))) return 'gym';
  if (/kitchen|kitchenette|break/.test(n)) return 'kitchen';
  // FICM 910/920 sleep-study rooms (residence-hall "Resident Room"s), and 950 apartments
  if (/^9[125]\d$/.test(u) || /resident room|bedroom|dorm room|sleep/.test(n)) return 'dorm';
  if (/conference|meeting|seminar/.test(n) || u === '350' || u === '680') return 'meeting';
  // a lounge by name wins over the department's space-use code (collaboration lounges are booked as 2xx / 3xx)
  if (/lounge|collaborat/.test(n)) return 'lounge';
  if (/lecture|auditorium/.test(n)) return 'lecture';
  if (/^1\d\d$/.test(u) || /classroom|class room/.test(n)) return 'classroom';
  if (/computer/.test(n)) return 'complab';
  if (/^2\d\d$/.test(u) || /\blab\b|laborator/.test(n)) return 'lab';
  if (/^3\d\d$/.test(u) || /office|wkst|workroom/.test(n)) return 'office';
  if (/lounge|study|library|reading/.test(n) || /^[46]\d\d$/.test(u)) return 'lounge';
  if (/^5\d\d$/.test(u)) return 'lab';
  return 'office';
}
