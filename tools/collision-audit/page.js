// Runs inside the game page (audit.mjs injects it). Defines window.__A: collision audited against what is drawn.
//
// One square of the map at a time:
//   1. The player and the camera are put in the square, so every level of detail in it is the near one, and the
//      visible meshes are voxelised (0.25 m cells, 0.25 m slabs, from 2 m under the lowest ground of the square to
//      38 m above it, or 30 m above its highest ground where that is more) into SOLID (walls, fences, vehicles,
//      trunks, glass) and PLANT (leaves, shrubs, grass).
//   2. `now`: a flood of where the player can stand today (step 0.42 m, body 1.8 m, radius 0.3 m). It reports
//        walk  standing places that drawn solid geometry cuts through (0.5 to 1.7 m above the feet), with how many
//              slabs of it are in one piece (4 and more: a wall)
//        inv   places where a collider stops the player and nothing is drawn within 0.75 m at body height
//   3. `want`: a flood of where the player should be able to stand, going by what is drawn. Drawn solid geometry
//      that fills a metre of the body height in one piece blocks. A collider blocks too, unless it is one that may give way (the caller's
//      list: colliders with a good part of their touchable edge bare) and nothing is drawn near it. It reports
//        wall   drawn blocking cells next to reachable ground: they need a collider, if none that stays is there
//        carve  cells of a collider that may give way, with nothing drawn: the collider has to go there
//        keep   its other cells, with the top of what is drawn there (0: nothing but a roof, the inside of a building),
//               the ground, and the top of what is firm there: solid geometry, a hedge, or what a module models
//               in plain green (its hedges and lawns), not what is named a grass, a flower or a shrub nor leaves on
//               cards, which a body goes through (FIRM_NONE: nothing firm). Six numbers a cell (keepN)
//        sky    its cells the flood did not get to that have nothing drawn on them or over them
//        expo   for every collider, how many cells of its edge the flood touched, and how many of those were bare
//               (nothing drawn in the way of a body within 0.75 m, or only something low the collider towers over)
//
// The inside of buildings the player can enter is left alone: their authors gave the furniture and floors boxes of
// their own, and the declared doorways (navOpen) stay open whatever is drawn in them.
(() => {
  const G = window.__G, H = window.__hifi, T = H.terrain, THREE = G.THREE;
  const CELL = 0.25, BH = 0.25, NB0 = 160, STEP = 0.42, HEIGHT = 1.8, RAD = 0.3, LEV = 3;
  const CLEAR1 = 5, CLEAR2 = 1, MOP = 6; // cells: free radius to start carving, to finish it, and how far finishing goes
  const BARE_MIN = 8, BARE_PART = 0.25; // a collider may give way when 2 m, and a quarter, of the edge the flood touched is bare
  const A = (window.__A = { meshes: [], ids: new Map(), kinds: new Map(), carvable: new Set(), chain: new Set(), never: new Set(), pool: new Map() });
  const root = G.level.root;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const frames = async (n) => { const f0 = window.__frames || 0, t0 = performance.now(); while ((window.__frames || 0) < f0 + n && performance.now() - t0 < 3000) await sleep(16); return (window.__frames || 0) - f0; };
  // typed arrays are reused from square to square (a fresh set each time is 40 MB of garbage)
  const arr = (name, Type, n, fill) => { const key = name + n; let a = A.pool.get(key); if (!a) A.pool.set(key, (a = new Type(n))); a.fill(fill); return a; };

  // ---- colliders, with where each came from
  A.init = () => {
    const B = G.physics.boxes, org = new Map();
    const k5 = (a, b, c, d, e) => `${a.toFixed(2)},${b.toFixed(2)},${c.toFixed(2)},${d.toFixed(2)},${e.toFixed(2)}`;
    for (const l of H.hot.list) {
      l.solids.forEach((s, i) => org.set(k5(s.bb[0], s.bb[1], s.bb[2], s.bb[3], s.top), `m:${l.name}:s${i}`));
      (l.boxes || []).forEach((b, i) => org.set(k5(b.min.x, b.min.z, b.max.x, b.max.z, b.max.y), `m:${l.name}:b${i}`));
    }
    for (const f of G.level.campus.footprints) {
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (let i = 0; i < f.poly.length; i += 2) { x0 = Math.min(x0, f.poly[i]); x1 = Math.max(x1, f.poly[i]); z0 = Math.min(z0, f.poly[i + 1]); z1 = Math.max(z1, f.poly[i + 1]); }
      org.set(k5(x0, z0, x1, z1, f.top), `o:${f.id}`);
    }
    const cols = [];
    let sum = 0;
    for (const b of B) {
      if (b.bulletOnly) continue;
      const o = b.tag === 'fix' ? 'fix' : org.get(k5(b.min.x, b.min.z, b.max.x, b.max.z, b.max.y)) || (b.playerOnly ? 'edge' : b.surface === 'wood' && !b.poly ? 'tree' : '?');
      cols.push({ x0: b.min.x, z0: b.min.z, x1: b.max.x, z1: b.max.z, y0: b.min.y, y1: b.max.y, poly: b.poly || null, org: o });
      sum += b.min.x + b.max.z * 3 + b.max.y * 7;
    }
    // the same order in every session, so a collider keeps its index from one Chrome to the next
    cols.sort((a, b) => a.x0 - b.x0 || a.z0 - b.z0 || a.x1 - b.x1 || a.z1 - b.z1 || a.y1 - b.y1 || a.y0 - b.y0 || (a.org < b.org ? -1 : a.org > b.org ? 1 : 0));
    A.cols = cols;
    const SH = 32, hash = new Map();
    cols.forEach((c, k) => {
      for (let x = Math.floor((c.x0 - RAD) / SH); x <= Math.floor((c.x1 + RAD) / SH); x++) for (let z = Math.floor((c.z0 - RAD) / SH); z <= Math.floor((c.z1 + RAD) / SH); z++) {
        const key = x * 100003 + z; let a = hash.get(key); if (!a) hash.set(key, (a = [])); a.push(k);
      }
    });
    A.near = (x0, z0, x1, z1) => { const s = new Set(); for (let x = Math.floor(x0 / SH); x <= Math.floor(x1 / SH); x++) for (let z = Math.floor(z0 / SH); z <= Math.floor(z1 / SH); z++) for (const k of hash.get(x * 100003 + z) || []) s.add(k); return [...s]; };
    A.modOf = new Map(H.hot.list.map((l) => [l.group, l.name]));
    // doorways the modules declare for bots (navOpen): a glass door drawn there does not block
    A.open = H.hot.list.flatMap((l) => (l.navOpen || []).map((q) => (q.length === 3 ? { ax: q[0], az: q[1], bx: q[0], bz: q[1], r: q[2] } : { ax: q[0], az: q[1], bx: q[2], bz: q[3], r: q[4] / 2 })));
    // the inside of the buildings the player can enter (half a metre in from their walls)
    A.interior = H.hot.list.flatMap((l) => (l.interiorBoxes || []).map((b) => [b.min.x + 0.5, b.min.z + 0.5, b.max.x - 0.5, b.max.z - 0.5]));
    const kinds = {}; for (const c of cols) { const k = c.org.split(':')[0]; kinds[k] = (kinds[k] || 0) + 1; }
    return {
      cols: cols.length, sum: Math.round(sum), kinds, open: A.open.length,
      bounds: [G.physics.bounds.min.x, G.physics.bounds.min.z, G.physics.bounds.max.x, G.physics.bounds.max.z],
      failed: H.hot.failed, pending: (H.hot.late && H.hot.late.pending) || [],
      modules: H.hot.list.map((l) => { const b = new THREE.Box3().setFromObject(l.group); return { name: l.name, box: [b.min.x, b.min.z, b.max.x, b.max.z].map(Math.round) }; }),
    };
  };

  // ---- what a mesh is: 0 solid, 1 plant, 2 by the colour of each triangle, 3 a plant that is firm (a clipped hedge),
  // -1 not there (glows, shadows, markings). Plants do not count as walls. Soft ones (1: what is named a grass, a
  // flower, a shrub, and leaves cut out of cards) do not hold a body up either; firm ones do (3, and the green
  // triangles of 2: a module models its hedges and lawns solid, in green, without a name)
  const NOT = /glow|halo|beam|flare|tree_shades|shadow|marking|impostor|ctx_far_|hotspot_proxy|hifi_water|forest_floor|ctx_land_mulch|ctx_land_dirt|ctx_land_paint|ground_chunk|ground_block|ground_horizon|campus_grass/i;
  const SOLID = /chain|fence|\bnet\b|_net|picket|rail|sign|grate|gate|truss|street_|roads_furn|vehicle|\bcar\b|\bbus\b|truck|trunk|bark|ctx_land_solid|wall|door|glass|window|column|brick|stone|conc/i;
  const PLANT = /shrub|hedge|grass|flower|understory|leaf|leaves|foliage|canopy|plant|bush|ivy|fern|vine|reed|crop|farm|palm|needles|tuft|mound|hort_|perennial|cattail|sedge|corn|soy/i;
  const HEDGE = /hedge/i;
  const FIRM_NONE = -100000; // keep: nothing firm is drawn at the cell
  const METAL = /chain|fence|\bnet\b|_net|picket|rail|sign|grate|gate|truss|street_|roads_furn|vehicle|\bcar\b|\bbus\b|truck|aircraft|steel|metal/i;
  const greenish = (r, g, b) => g > r * 1.25 && g > b * 1.25; // linear colour
  const kindOf = (o, m) => {
    let k = A.kinds.get(m.uuid + o.name);
    if (k !== undefined) return k;
    const path = []; for (let q = o; q && q.parent !== root && q !== root; q = q.parent) if (q.name) path.unshift(q.name); // below the module's own group
    const top = (() => { let q = o; while (q.parent && q.parent !== root) q = q.parent; return A.modOf.get(q) ? '' : q.name; })();
    const src = (m.map && m.map.source && m.map.source.data && (m.map.source.data.src || m.map.source.data.currentSrc)) || '';
    const s1 = `${top} ${path.slice(-2).join('/')} ${m.name || ''}`, s = `${s1} ${(m.map && m.map.name) || ''} ${String(src).split('/').pop()}`;
    const seeThrough = m.transparent && m.opacity < 1 && !(m.alphaTest > 0);
    if (m.visible === false || m.colorWrite === false || m.blending === THREE.AdditiveBlending || (m.transparent && m.opacity < 0.15) || NOT.test(s1)) k = -1;
    else if (SOLID.test(s) || seeThrough || m.metalness > 0.3) k = 0;
    else if (PLANT.test(s)) k = HEDGE.test(s) ? 3 : 1;
    else if (o.geometry.attributes.color && m.vertexColors) k = 2;
    else if (m.color && greenish(m.color.r, m.color.g, m.color.b)) k = 3; // green and no plant's name: a module's hedge or lawn, modelled solid
    else if (m.alphaTest > 0) k = 1; // cut-out cards that are not fences or signs: leaves
    else k = 0;
    A.kinds.set(m.uuid + o.name, k);
    return k;
  };
  const idOf = (o, mod) => {
    let id = A.ids.get(o);
    if (id) return id;
    const path = []; for (let q = o; q && q !== root; q = q.parent) if (q.name) path.unshift(q.name);
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    const mat = (m && (m.name || (m.color && '#' + m.color.getHexString()))) || '';
    A.meshes.push({ mod, path: path.join('/').slice(0, 120), mat, metal: METAL.test(path.join('/') + ' ' + mat) || !!(m && m.metalness > 0.5) });
    id = A.meshes.length; A.ids.set(o, id);
    return id;
  };

  // ---- one square. opt: { png, flood: 'both' | 'want', poses }
  A.tile = async (tx, tz, size, pad, opt = {}) => {
    const t0 = performance.now();
    const x0 = tx - pad, z0 = tz - pad, x1 = tx + size + pad, z1 = tz + size + pad;
    const nx = Math.round((x1 - x0) / CELL), nz = Math.round((z1 - z0) / CELL), N = nx * nz;
    const terr = arr('terr', Float32Array, N, 0);
    let tmin = Infinity, tmax = -Infinity;
    for (let r = 0; r < nz; r++) for (let c = 0; c < nx; c++) { const h = T.heightAt(x0 + (c + 0.5) * CELL, z0 + (r + 0.5) * CELL); terr[r * nx + c] = h; if (h < tmin) tmin = h; if (h > tmax) tmax = h; }
    // the slabs, from 2 m under the lowest ground: 40 m of them, and more where the ground climbs (the bluff over the
    // river), so that there are 30 m over the highest ground too. Without that a house up the slope is not seen at all
    const NB = Math.max(NB0, Math.min(960, Math.ceil((tmax - tmin + 32) / BH / 32) * 32)), NW = NB / 32;
    const y0 = tmin - 2, yTop = y0 + NB * BH;
    const VS = arr('VS', Uint32Array, N * NW, 0), VP = arr('VP', Uint32Array, N * NW, 0);
    const VH = arr('VH', Uint32Array, N * NW, 0); // the plants that are firm (hedges, a module's plain green geometry): they are in VP too
    const who = arr('who', Uint16Array, N, 0), whoAny = arr('whoAny', Uint16Array, N, 0);
    const ex0 = arr('ex0', Float32Array, N, Infinity), ex1 = arr('ex1', Float32Array, N, -Infinity), ez0 = arr('ez0', Float32Array, N, Infinity), ez1 = arr('ez1', Float32Array, N, -Infinity);
    // the exact top of the firm geometry in a cell (solid, or a firm plant: a hedge a metre high is not as low as the
    // kerb it grows behind), for what ends within 1.2 m of the ground (the slabs are too coarse to tell a kerb from a
    // planter wall)
    const lowY = arr('lowY', Float32Array, N, -Infinity);
    let V = VS, curId = 0, curTop = 0, solid = true, tris = 0, meshes = 0;

    // --- a convex polygon (x at 3i, z at 3i+2) into the slab `bin`: every cell it touches
    const scan = (p, n, bin) => {
      let zmin = Infinity, zmax = -Infinity;
      for (let i = 0; i < n; i++) { const z = p[i * 3 + 2]; if (z < zmin) zmin = z; if (z > zmax) zmax = z; }
      const r0 = Math.max(0, Math.floor((zmin - z0) / CELL)), r1 = Math.min(nz - 1, Math.floor((zmax - z0) / CELL));
      const w = bin >> 5, bit = 1 << (bin & 31), ylo = y0 + bin * BH;
      for (let r = r0; r <= r1; r++) {
        const za = z0 + r * CELL, zb = za + CELL;
        let xa = Infinity, xb = -Infinity;
        for (let i = 0; i < n; i++) {
          const j = i + 1 === n ? 0 : i + 1;
          const px = p[i * 3], pz = p[i * 3 + 2], qx = p[j * 3], qz = p[j * 3 + 2];
          if ((pz < za && qz < za) || (pz > zb && qz > zb)) continue;
          let ta = 0, tb = 1;
          if (pz !== qz) { const u = (za - pz) / (qz - pz), v = (zb - pz) / (qz - pz); ta = Math.max(0, Math.min(u, v)); tb = Math.min(1, Math.max(u, v)); }
          const xu = px + (qx - px) * ta, xv = px + (qx - px) * tb;
          if (xu < xa) xa = xu; if (xu > xb) xb = xu; if (xv < xa) xa = xv; if (xv > xb) xb = xv;
        }
        if (xa > xb) continue;
        const c0 = Math.max(0, Math.floor((xa - x0) / CELL)), c1 = Math.min(nx - 1, Math.floor((xb - x0) / CELL));
        const zl = Math.max(za, zmin), zh = Math.min(zb, zmax);
        for (let c = c0; c <= c1; c++) {
          const i = r * nx + c;
          V[i * NW + w] |= bit;
          if (ylo < terr[i] + 1.2 && (solid || V === VH)) { const yy = Math.min(curTop, ylo + BH); if (yy > lowY[i]) lowY[i] = yy; }
          if (!solid) continue;
          whoAny[i] = curId;
          if (ylo + BH > terr[i] - 0.5 && ylo < terr[i] + 2.5) { // how far the solid geometry reaches inside the cell, near the ground
            const cx0 = x0 + c * CELL, a = Math.max(xa, cx0), b = Math.min(xb, cx0 + CELL);
            if (a < ex0[i]) ex0[i] = a; if (b > ex1[i]) ex1[i] = b; if (zl < ez0[i]) ez0[i] = zl; if (zh > ez1[i]) ez1[i] = zh;
            if (ylo + BH > terr[i] + 0.5 && ylo < terr[i] + 1.7) who[i] = curId;
          }
        }
      }
    };
    const P0 = new Float64Array(9), P1 = new Float64Array(36), P2 = new Float64Array(36);
    const clipY = (src, n, y, above, dst) => {
      let m = 0;
      for (let i = 0; i < n; i++) {
        const j = i + 1 === n ? 0 : i + 1;
        const ax = src[i * 3], ay = src[i * 3 + 1], az = src[i * 3 + 2], bx = src[j * 3], by = src[j * 3 + 1], bz = src[j * 3 + 2];
        const ain = above ? ay >= y : ay <= y, bin = above ? by >= y : by <= y;
        if (ain) { dst[m * 3] = ax; dst[m * 3 + 1] = ay; dst[m * 3 + 2] = az; m++; }
        if (ain !== bin) { const t = (y - ay) / (by - ay); dst[m * 3] = ax + (bx - ax) * t; dst[m * 3 + 1] = y; dst[m * 3 + 2] = az + (bz - az) * t; m++; }
      }
      return m;
    };
    const tri = (ax, ay, az, bx, by, bz, cx, cy, cz) => {
      const mnx = Math.min(ax, bx, cx), mxx = Math.max(ax, bx, cx);
      if (mxx < x0 || mnx > x1) return;
      const mnz = Math.min(az, bz, cz), mxz = Math.max(az, bz, cz);
      if (mxz < z0 || mnz > z1) return;
      const mny = Math.min(ay, by, cy), mxy = Math.max(ay, by, cy);
      if (mxy < y0 || mny >= yTop) return;
      tris++; curTop = mxy;
      const b0 = Math.max(0, Math.floor((mny - y0) / BH)), b1 = Math.min(NB - 1, Math.floor((mxy - y0) / BH));
      P0[0] = ax; P0[1] = ay; P0[2] = az; P0[3] = bx; P0[4] = by; P0[5] = bz; P0[6] = cx; P0[7] = cy; P0[8] = cz;
      if (b0 === b1) { scan(P0, 3, b0); return; }
      for (let b = b0; b <= b1; b++) {
        const n1 = clipY(P0, 3, y0 + b * BH, true, P1); if (n1 < 1) continue;
        const n2 = clipY(P1, n1, y0 + (b + 1) * BH, false, P2); if (n2 < 1) continue;
        scan(P2, n2, b);
      }
    };

    // --- the meshes
    const bb = new THREE.Box3(), m4 = new THREE.Matrix4();
    let buf = A.buf || (A.buf = new Float64Array(3 * 65536));
    const out = (b) => b.max.x < x0 || b.min.x > x1 || b.max.z < z0 || b.min.z > z1 || b.max.y < y0 || b.min.y > yTop;
    const seen = new Set();
    const addMesh = (o, mod) => {
      const g = o.geometry, pos = g.attributes && g.attributes.position;
      if (!pos || !pos.count) return;
      if (!g.boundingBox) g.computeBoundingBox();
      if (!o.isInstancedMesh) {
        bb.copy(g.boundingBox).applyMatrix4(o.matrixWorld); if (out(bb)) return;
        if (seen.has(o.id)) return; // the instances of an instanced mesh change with the camera: those are read at every pose
        seen.add(o.id);
      }
      const mats = Array.isArray(o.material) ? o.material : null;
      const kind1 = mats ? 0 : o.material ? kindOf(o, o.material) : -1;
      if (!mats && kind1 < 0) return;
      curId = idOf(o, mod); meshes++;
      const idx = g.index ? g.index.array : null, total = idx ? idx.length : pos.count;
      const start = g.drawRange.start || 0, end = Math.min(total, start + (isFinite(g.drawRange.count) ? g.drawRange.count : total));
      const nv = pos.count, fast = !pos.isInterleavedBufferAttribute && pos.array instanceof Float32Array && pos.itemSize === 3 && !pos.normalized, pa = pos.array;
      const col = g.attributes.color || null, mc = o.material && !mats && o.material.color ? o.material.color : { r: 1, g: 1, b: 1 };
      if (buf.length < nv * 3) buf = A.buf = new Float64Array(nv * 3);
      const ranges = mats ? (g.groups.length ? g.groups : [{ start: 0, count: total, materialIndex: 0 }]).map((q) => [Math.max(start, q.start), Math.min(end, q.start + q.count), mats[q.materialIndex] ? kindOf(o, mats[q.materialIndex]) : -1]) : [[start, end, kind1]];
      const one = (e) => {
        for (let i = 0; i < nv; i++) {
          const x = fast ? pa[i * 3] : pos.getX(i), y = fast ? pa[i * 3 + 1] : pos.getY(i), z = fast ? pa[i * 3 + 2] : pos.getZ(i);
          buf[i * 3] = e[0] * x + e[4] * y + e[8] * z + e[12]; buf[i * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; buf[i * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
        }
        for (const [s, en, kind] of ranges) {
          if (kind < 0) continue;
          solid = kind === 0; V = solid ? VS : VP;
          for (let t = s; t + 2 < en; t += 3) {
            const ia = idx ? idx[t] : t, ib = idx ? idx[t + 1] : t + 1, ic = idx ? idx[t + 2] : t + 2;
            if (kind === 2) {
              const r = (col.getX(ia) + col.getX(ib) + col.getX(ic)) * mc.r, gg = (col.getY(ia) + col.getY(ib) + col.getY(ic)) * mc.g, b = (col.getZ(ia) + col.getZ(ib) + col.getZ(ic)) * mc.b;
              solid = !greenish(r, gg, b); V = solid ? VS : VP;
            }
            const a = ia * 3, b = ib * 3, c = ic * 3;
            tri(buf[a], buf[a + 1], buf[a + 2], buf[b], buf[b + 1], buf[b + 2], buf[c], buf[c + 1], buf[c + 2]);
            if (kind === 3 || (kind === 2 && !solid)) { V = VH; tri(buf[a], buf[a + 1], buf[a + 2], buf[b], buf[b + 1], buf[b + 2], buf[c], buf[c + 1], buf[c + 2]); V = VP; }
          }
        }
      };
      if (o.isInstancedMesh) {
        for (let k = 0; k < o.count; k++) { o.getMatrixAt(k, m4); m4.premultiply(o.matrixWorld); bb.copy(g.boundingBox).applyMatrix4(m4); if (out(bb)) continue; one(m4.elements); }
      } else one(o.matrixWorld.elements);
    };
    const walk = (o, mod) => {
      if (!o.visible) return;
      if (o.isMesh && !o.isSkinnedMesh && o.geometry) addMesh(o, mod);
      for (const c of o.children) walk(c, mod);
    };
    const pass = () => {
      // audit.mjs (not --lazy-interiors): every built lazy interior is drawn, whatever hotspots.js' distance-based
      // visibility (and floor split) says for the shot camera, then put back as it was
      const forced = [];
      if (A.allInteriors) for (const l of H.hot.list) {
        const it = l.interior;
        if (!it || it.state !== 'built' || !it.group) continue;
        for (const g of [it.group, ...(it.floors || []).map((f) => f.group)]) if (!g.visible) { g.visible = true; forced.push(g); }
      }
      root.updateMatrixWorld(true);
      for (const c of root.children) {
        if (c.name.startsWith('hotspot_proxy_') || c.name === 'hifi_cam_probe') continue;
        walk(c, A.modOf.get(c) || c.name);
      }
      for (const g of forced) g.visible = false;
    };
    const cx = tx + size / 2, cz = tz + size / 2, gy = T.heightAt(cx, cz);
    const poses = opt.poses || [[cx, gy + 40, cz, cx + 0.01, gy, cz + 0.4], [cx, gy + 1.7, cz, cx + 10, gy + 1.7, cz]];
    let waited = 0;
    for (const p of poses) {
      // the player too: trees, grass and some modules pick their detail from where the player is, not from the shot camera
      if (G.player && G.player.pos) { G.player.pos.set(cx, gy + 0.05, cz); if (G.player.vel) G.player.vel.set(0, 0, 0); }
      window.__setShot({ cam: p.join(','), fov: 120 });
      waited += await frames(6);
      pass();
    }
    const tVox = performance.now();

    // ---- colliders per cell, as a linked list. An entry is k * 4 + bits: 1 the cell centre is inside the collider,
    // 2 the collider reaches into the cell (else only its margin of one body radius does)
    const cols = A.cols, near = A.near(x0 - RAD, z0 - RAD, x1 + RAD, z1 + RAD);
    const head = arr('head', Int32Array, N, -1), next = [], ent = [];
    const put = (i, k, bits) => {
      for (let e = head[i]; e >= 0; e = next[e]) if (ent[e] >> 2 === k) { ent[e] |= bits; return; }
      next.push(head[i]); ent.push(k * 4 + bits); head[i] = ent.length - 1;
    };
    const R2 = RAD * RAD, T2 = 0.13 * 0.13;
    for (const k of near) {
      const c = cols[k];
      const c0 = Math.max(0, Math.floor((c.x0 - RAD - x0) / CELL)), c1 = Math.min(nx - 1, Math.floor((c.x1 + RAD - x0) / CELL));
      const r0 = Math.max(0, Math.floor((c.z0 - RAD - z0) / CELL)), r1 = Math.min(nz - 1, Math.floor((c.z1 + RAD - z0) / CELL));
      if (c0 > c1 || r0 > r1) continue;
      if (!c.poly) {
        for (let r = r0; r <= r1; r++) for (let q = c0; q <= c1; q++) {
          const px = x0 + (q + 0.5) * CELL, pz = z0 + (r + 0.5) * CELL;
          const dx = Math.max(c.x0 - px, 0, px - c.x1), dz = Math.max(c.z0 - pz, 0, pz - c.z1), d2 = dx * dx + dz * dz;
          if (d2 <= R2) put(r * nx + q, k, (d2 === 0 ? 1 : 0) | (d2 <= T2 ? 2 : 0));
        }
        continue;
      }
      const p = c.poly, n = p.length / 2, xs = [];
      for (let r = r0; r <= r1; r++) { // inside: a scanline through the cell centres
        const pz = z0 + (r + 0.5) * CELL; xs.length = 0;
        for (let i = 0, j = n - 1; i < n; j = i++) { const zi = p[i * 2 + 1], zj = p[j * 2 + 1]; if ((zi > pz) !== (zj > pz)) xs.push(p[i * 2] + ((pz - zi) / (zj - zi)) * (p[j * 2] - p[i * 2])); }
        xs.sort((a, b) => a - b);
        for (let s = 0; s + 1 < xs.length; s += 2) {
          const a = Math.max(c0, Math.ceil((xs[s] - x0) / CELL - 0.5)), b = Math.min(c1, Math.floor((xs[s + 1] - x0) / CELL - 0.5));
          for (let q = a; q <= b; q++) put(r * nx + q, k, 3);
        }
      }
      for (let i = 0, j = n - 1; i < n; j = i++) { // near an edge
        const ax = p[j * 2], az = p[j * 2 + 1], bx = p[i * 2], bz = p[i * 2 + 1], dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz;
        const q0 = Math.max(0, Math.floor((Math.min(ax, bx) - RAD - x0) / CELL)), q1 = Math.min(nx - 1, Math.floor((Math.max(ax, bx) + RAD - x0) / CELL));
        const s0 = Math.max(0, Math.floor((Math.min(az, bz) - RAD - z0) / CELL)), s1 = Math.min(nz - 1, Math.floor((Math.max(az, bz) + RAD - z0) / CELL));
        for (let r = s0; r <= s1; r++) for (let q = q0; q <= q1; q++) {
          const px = x0 + (q + 0.5) * CELL, pz = z0 + (r + 0.5) * CELL;
          const t = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / L)) : 0, ex = ax + dx * t - px, ez = az + dz * t - pz, d2 = ex * ex + ez * ez;
          if (d2 <= R2) put(r * nx + q, k, d2 <= T2 ? 2 : 0);
        }
      }
    }
    // declared doorways (1) and the inside of enterable buildings (2)
    const zoneOf = arr('zone', Uint8Array, N, 0);
    for (const d of A.open) {
      const r = d.r + 0.4;
      if (Math.max(d.ax, d.bx) + r < x0 || Math.min(d.ax, d.bx) - r > x1 || Math.max(d.az, d.bz) + r < z0 || Math.min(d.az, d.bz) - r > z1) continue;
      const q0 = Math.max(0, Math.floor((Math.min(d.ax, d.bx) - r - x0) / CELL)), q1 = Math.min(nx - 1, Math.floor((Math.max(d.ax, d.bx) + r - x0) / CELL));
      const s0 = Math.max(0, Math.floor((Math.min(d.az, d.bz) - r - z0) / CELL)), s1 = Math.min(nz - 1, Math.floor((Math.max(d.az, d.bz) + r - z0) / CELL));
      const dx = d.bx - d.ax, dz = d.bz - d.az, L = dx * dx + dz * dz;
      for (let rr = s0; rr <= s1; rr++) for (let q = q0; q <= q1; q++) {
        const px = x0 + (q + 0.5) * CELL, pz = z0 + (rr + 0.5) * CELL;
        const t = L ? Math.max(0, Math.min(1, ((px - d.ax) * dx + (pz - d.az) * dz) / L)) : 0;
        if ((d.ax + dx * t - px) ** 2 + (d.az + dz * t - pz) ** 2 <= r * r) zoneOf[rr * nx + q] |= 1;
      }
    }
    for (const b of A.interior) {
      if (b[2] < x0 || b[0] > x1 || b[3] < z0 || b[1] > z1) continue;
      const q0 = Math.max(0, Math.ceil((b[0] - x0) / CELL - 0.5)), q1 = Math.min(nx - 1, Math.floor((b[2] - x0) / CELL - 0.5));
      const s0 = Math.max(0, Math.ceil((b[1] - z0) / CELL - 0.5)), s1 = Math.min(nz - 1, Math.floor((b[3] - z0) / CELL - 0.5));
      for (let rr = s0; rr <= s1; rr++) for (let q = q0; q <= q1; q++) zoneOf[rr * nx + q] |= 2;
    }
    const tCol = performance.now();

    // ---- helpers over the voxels
    const mask = new Uint32Array(NW);
    const setMask = (lo, hi) => { // the slabs touching [lo, hi)
      mask.fill(0);
      const b0 = Math.max(0, Math.floor((lo - y0) / BH)), b1 = Math.min(NB - 1, Math.ceil((hi - y0) / BH) - 1);
      for (let b = b0; b <= b1; b++) mask[b >> 5] |= 1 << (b & 31);
    };
    const hit = NW === 5
      ? (v, i) => { const o = i * 5; return ((v[o] & mask[0]) | (v[o + 1] & mask[1]) | (v[o + 2] & mask[2]) | (v[o + 3] & mask[3]) | (v[o + 4] & mask[4])) !== 0; }
      : (v, i) => { const o = i * NW; for (let w = 0; w < NW; w++) if (v[o + w] & mask[w]) return true; return false; };
    const bit = (v, i, b) => b >= 0 && b < NB && (v[i * NW + (b >> 5)] & (1 << (b & 31))) !== 0;
    // how much of a body's height the solid geometry at i fills in one piece, in slabs: 4 and more (a metre) is a wall, a
    // fence, the side of a car. Less is a bench or a low wall, and so are slabs drawn one over the other with air between
    // (a module's flat street floating over the real one), however many
    const runOf = (i, f) => {
      let run = 0, best = 0;
      for (let b = Math.max(0, Math.floor((f + 0.5 - y0) / BH)), b1 = Math.min(NB - 1, Math.ceil((f + 1.7 - y0) / BH) - 1); b <= b1; b++) {
        if (bit(VS, i, b)) { if (++run > best) best = run; } else run = 0;
      }
      return best;
    };
    const WALL = 4;
    // plants that stand in the way: leaves filling most of the body height over the ground (a hedge, a spruce); low
    // grasses and flowers, and the crown of a tree overhead, do not
    // A lower plant counts for a collider made to its height (a clipped hedge under a hedge-high box): plantTop is how
    // high the leaves reach from the ground up
    const tallP = arr('tallP', Uint8Array, N, 0), plantTop = arr('plantTop', Float32Array, N, -Infinity);
    for (let i = 0; i < N; i++) {
      const o = i * NW;
      let any = 0; for (let w = 0; w < NW; w++) any |= VP[o + w];
      if (!any) continue;
      let n = 0;
      for (let q = 0; q < 4; q++) { setMask(terr[i] + 0.5 + q * 0.3, terr[i] + 0.8 + q * 0.3); if (hit(VP, i)) n++; }
      if (n >= 3) tallP[i] = 1;
      let top = -1;
      for (let b = Math.max(0, Math.floor((terr[i] + 0.2 - y0) / BH)), gap = 0; b < NB && gap < 3; b++) { if (bit(VP, i, b)) { top = b + 1; gap = 0; } else gap++; }
      if (top >= 0) plantTop[i] = y0 + top * BH;
    }
    // is anything drawn within `rad` cells in the way of a body standing at f: solid geometry that reaches higher above
    // the feet than a step (a kerb does not, a seat wall does), or a plant that stands in the way
    const BODY = STEP;
    const nearHit = (i, rad, f, colliderTop = Infinity) => {
      const bS = Math.floor((f + BODY - y0) / BH); // the slab f + BODY is in: what is drawn in it counts by its exact top
      setMask(y0 + (bS + 1) * BH + 1e-6, f + 1.7);
      const r = Math.floor(i / nx), c = i - r * nx;
      for (let dr = -rad; dr <= rad; dr++) for (let dc = -rad; dc <= rad; dc++) {
        const rr = r + dr, cc = c + dc; if (rr < 0 || cc < 0 || rr >= nz || cc >= nx) continue;
        const j = rr * nx + cc, level = Math.abs(terr[j] - f) < 0.6;
        if (hit(VS, j) || (bit(VS, j, bS) && (!level || lowY[j] > f + BODY))) return true;
        if (Math.abs(terr[j] - f) < 1.5 && (tallP[j] || (plantTop[j] > f + BODY && plantTop[j] >= colliderTop - 0.6))) return true;
      }
      return false;
    };
    const colTop = (j, f) => { // the top of what is drawn at j from the feet up (a gap of 0.75 m ends it), as a slab number; -1: nothing
      let b = Math.max(0, Math.floor((f + 0.3 - y0) / BH)), gap = -2, top = -1;
      for (; b < NB && gap < 3; b++) { if (bit(VS, j, b) || bit(VP, j, b)) { top = b + 1; gap = 0; } else gap++; }
      return top;
    };
    const firmTop = (j, f) => { // the same for what is firm: solid geometry and firm plants
      let b = Math.max(0, Math.floor((f + 0.3 - y0) / BH)), gap = -2, top = -1;
      for (; b < NB && gap < 3; b++) { if (bit(VS, j, b) || bit(VH, j, b)) { top = b + 1; gap = 0; } else gap++; }
      return top;
    };
    // what is drawn near j is low (2 m at most) and the collider stands half a metre or more over what is firm there
    // (solid geometry, a hedge; grasses and shrubs are low things but not firm ones): a planting bed with a knee-high
    // wall under a block as high as its trees, a bench under a block twice its height, which nobody can jump over
    const OVER = 0.5;
    const lowNear = (i, f, c) => {
      const r = Math.floor(i / nx), q = i - r * nx;
      let top = -1, firm = -1, exact = -Infinity;
      for (let dr = -3; dr <= 3; dr++) for (let dc = -3; dc <= 3; dc++) {
        const rr = r + dr, cc = q + dc; if (rr < 0 || cc < 0 || rr >= nz || cc >= nx) continue;
        top = Math.max(top, colTop(rr * nx + cc, f));
        firm = Math.max(firm, firmTop(rr * nx + cc, f));
        exact = Math.max(exact, lowY[rr * nx + cc]);
      }
      if (top < 0) return true;
      let yf = firm >= 0 ? y0 + firm * BH : f;
      if (yf < f + 1.2 && exact > f) yf = Math.min(yf, exact + 0.02); // a low wall: its own height, not the slab's
      return y0 + top * BH <= f + 2 && c.y1 > yf + OVER;
    };
    const blocks = (c, f) => c.y1 > f + STEP && c.y0 < f + HEIGHT;
    const blockerAt = (j, f) => { for (let e = head[j]; e >= 0; e = next[e]) if (blocks(cols[ent[e] >> 2], f)) return ent[e] >> 2; return -1; };
    const groundAt = (j, f) => { let g = terr[j]; for (let e = head[j]; e >= 0; e = next[e]) { const c = cols[ent[e] >> 2]; if (c.y1 <= f + STEP + 1e-4 && c.y1 > g) g = c.y1; } return g; };
    const carvable = A.carvable;
    const lowestTop = (j, f) => { let t = Infinity; for (let e = head[j]; e >= 0; e = next[e]) { const c = cols[ent[e] >> 2]; if (blocks(c, f) && c.y1 < t) t = c.y1; } return t; };
    const allCarvable = (j, f) => { for (let e = head[j]; e >= 0; e = next[e]) if (blocks(cols[ent[e] >> 2], f) && !carvable.has(ent[e] >> 2)) return false; return true; };
    const inTile = (j) => { const r = Math.floor(j / nx), c = j - r * nx, px = x0 + (c + 0.5) * CELL, pz = z0 + (r + 0.5) * CELL; return px >= tx && px < tx + size && pz >= tz && pz < tz + size; };
    const DR = [-1, 1, 0, 0], DC = [0, 0, -1, 1];

    // ---- a flood from the rim of the square over the ground and the collider tops; enter(i, j, f) gives the new feet height or null
    const flood = (tag, enter) => {
      const feet = arr('feet' + tag, Float32Array, N * LEV, NaN), nlev = arr('nlev' + tag, Uint8Array, N, 0), q = [];
      const tryAdd = (j, f) => {
        for (let l = 0; l < nlev[j]; l++) if (Math.abs(feet[j * LEV + l] - f) < 0.3) return false;
        if (nlev[j] >= LEV) return false;
        feet[j * LEV + nlev[j]] = f; q.push(j * 4 + nlev[j]); nlev[j]++;
        return true;
      };
      for (let r = 0; r < nz; r++) for (let c = 0; c < nx; c++) {
        if (r > 0 && c > 0 && r < nz - 1 && c < nx - 1) continue;
        const j = r * nx + c; if (blockerAt(j, terr[j]) < 0) { setMask(terr[j] + 0.5, terr[j] + 1.7); if (!hit(VS, j)) tryAdd(j, groundAt(j, terr[j])); }
      }
      for (let h = 0; h < q.length; h++) {
        const i = q[h] >> 2, f = feet[i * LEV + (q[h] & 3)], r = Math.floor(i / nx), c = i - r * nx;
        for (let d = 0; d < 4; d++) {
          const rr = r + DR[d], cc = c + DC[d];
          if (rr < 0 || cc < 0 || rr >= nz || cc >= nx) continue;
          const j = rr * nx + cc, g = enter(i, j, f);
          if (g !== null) tryAdd(j, g);
        }
      }
      return { feet, nlev, q, tryAdd };
    };

    // ---- now: where the player can stand today
    const inv = [], walkOut = [];
    let reachNow = 0;
    const nowLev = arr('nowlev', Uint8Array, N, 0);
    if (opt.flood !== 'want') {
      const invSeen = arr('invSeen', Uint8Array, N, 0);
      const now = flood('n', (i, j, f) => {
        const k = blockerAt(j, f);
        if (k < 0) return groundAt(j, f);
        if (!invSeen[j] && inTile(j)) {
          invSeen[j] = 1;
          if (!nearHit(j, 3, f, cols[k].y1)) inv.push(j % nx, Math.floor(j / nx), Math.round(f * 100), k, nearHit(j, 8, f, cols[k].y1) ? 1 : 2);
        }
        return null;
      });
      for (let i = 0; i < N; i++) {
        nowLev[i] = now.nlev[i];
        if (now.nlev[i]) reachNow++;
        if (!inTile(i)) continue;
        for (let l = 0; l < now.nlev[i]; l++) {
          const f = now.feet[i * LEV + l];
          setMask(f + 0.5, f + 1.7);
          if (!hit(VS, i)) continue;
          walkOut.push(i % nx, Math.floor(i / nx), Math.round(f * 100), runOf(i, f), zoneOf[i], (Math.abs(f - terr[i]) < 0.3 && who[i]) || whoAny[i]);
        }
      }
    }

    // ---- want: where the player should be able to stand, by what is drawn
    const topOf = (j, f) => { // the top of the drawn solid column that starts at body height (a 0.75 m gap ends it)
      let b = Math.floor((f + 0.5 - y0) / BH), gap = 0, top = b;
      for (; b < NB && gap < 3; b++) { if (bit(VS, j, b)) { top = b + 1; gap = 0; } else gap++; }
      return y0 + top * BH;
    };
    const underOf = (j, f, cap) => { // the lowest drawn solid above the head, under `cap`
      for (let b = Math.ceil((f + HEIGHT - y0) / BH); b < NB && y0 + b * BH < cap; b++) if (bit(VS, j, b)) return y0 + b * BH;
      return NaN;
    };
    const blocksDrawn = (j, f) => !(zoneOf[j] & 1) && runOf(j, f) >= WALL;
    const keeperAt = (j, f) => { // the collider that stops the flood at j: one that keeps its place, if there is one
      let any = -1;
      for (let e = head[j]; e >= 0; e = next[e]) { const k = ent[e] >> 2; if (!blocks(cols[k], f)) continue; if (!carvable.has(k)) return k; any = k; }
      return any;
    };
    const whole = (c) => c.x0 >= x0 && c.x1 <= x1 && c.z0 >= z0 && c.z1 <= z1; // all of it is in this square and its margin
    let want, wall, carve, carveSeen, carved, expo, rounds = 0;
    const grown = [];
    for (;;) {
      const wallSeen = new Set(), expoSeen = arr('expoSeen', Uint8Array, N, 0);
      wall = []; carve = []; carveSeen = new Set(); expo = new Map(); carved = arr('carved', Uint8Array, N, 0);
      const noteWall = (j, f) => {
        if (!inTile(j) || zoneOf[j] & 2) return;
        const key = j * 8 + (Math.round(f * 2) & 7);
        if (wallSeen.has(key)) return;
        wallSeen.add(key);
        const ks = []; for (let e = head[j]; e >= 0; e = next[e]) if (blocks(cols[ent[e] >> 2], f)) ks.push(ent[e] >> 2);
        const flat = Math.abs(f - terr[j]) < 0.6 && ex0[j] <= ex1[j];
        wall.push([j % nx, Math.floor(j / nx), Math.round(f * 100), Math.round(topOf(j, f) * 100), flat ? [ex0[j], ex1[j], ez0[j], ez1[j]].map((v) => Math.round(v * 100)) : null, (Math.abs(f - terr[j]) < 0.3 && who[j]) || whoAny[j], ks, Math.abs(f - terr[j]) < 0.6 ? 1 : 0]);
      };
      const noteCarve = (j, f) => { // only where the collider itself is: its body-radius margin follows from that
        if (!inTile(j) || zoneOf[j] & 2) return;
        for (let e = head[j]; e >= 0; e = next[e]) {
          const k = ent[e] >> 2, c = cols[k];
          if (!(ent[e] & 2) || !blocks(c, f)) continue;
          const kk = j * 131072 + k;
          if (carveSeen.has(kk)) continue;
          carveSeen.add(kk);
          const u = underOf(j, f, c.y1 + 0.3);
          carve.push(j % nx, Math.floor(j / nx), k, isNaN(u) ? -32768 : Math.round(u * 100));
        }
      };
      // one more cell of the edge of the collider that stopped the flood; bare when nothing is drawn near it in the way
      // of a body, or only something low that the collider towers over.
      // Counted over the square (for the totals of the whole map) and over the square with its margin (to decide here)
      const noteExpo = (j, f) => {
        if (expoSeen[j]) return;
        expoSeen[j] = 1;
        const k = keeperAt(j, f);
        let a = expo.get(k); if (!a) expo.set(k, (a = [k, 0, 0, 0, 0]));
        const bare = !nearHit(j, 3, f, cols[k].y1) || lowNear(j, f, cols[k]);
        a[3]++; if (bare) a[4]++;
        if (inTile(j)) { a[1]++; if (bare) a[2]++; }
      };
      want = flood('w', (i, j, f) => {
        if (blocksDrawn(j, f)) { noteWall(j, f); return null; }
        const k = blockerAt(j, f);
        if (k < 0) return groundAt(j, f);
        if (zoneOf[j] & 2 || !allCarvable(j, f)) { noteExpo(j, f); return null; } // a collider that keeps its place (most do)
        if (nearHit(j, CLEAR1, f, lowestTop(j, f))) return null; // something is drawn here: the collider has its reason
        noteCarve(j, f); carved[j] = 1;
        return Math.max(terr[j], groundAt(j, f));
      });
      // finish the colliders that give way, up to what is drawn: from every reached place, at most MOP cells in, with a
      // narrow probe (so a collider fatter than what is drawn is trimmed, and a door-sized gap is not a way in)
      let front = want.q.slice();
      for (let depth = 0; depth < MOP && front.length; depth++) {
        const nextFront = [];
        for (const s of front) {
          const i = s >> 2, f = want.feet[i * LEV + (s & 3)], r = Math.floor(i / nx), c = i - r * nx;
          for (let d = 0; d < 4; d++) {
            const rr = r + DR[d], cc = c + DC[d];
            if (rr < 0 || cc < 0 || rr >= nz || cc >= nx) continue;
            const j = rr * nx + cc;
            if (want.nlev[j]) continue;
            if (blocksDrawn(j, f)) { noteWall(j, f); continue; }
            if (blockerAt(j, f) < 0 || zoneOf[j] & 2 || !allCarvable(j, f)) continue;
            if (nearHit(j, CLEAR2, f, lowestTop(j, f))) continue;
            noteCarve(j, f); carved[j] = 2;
            const n0 = want.q.length;
            if (want.tryAdd(j, Math.max(terr[j], groundAt(j, f)))) nextFront.push(want.q[n0]);
          }
        }
        front = nextFront;
      }
      rounds++;
      // colliders behind the ones that gave way (the rows of a grandstand, one behind the other), in the modules where
      // that is allowed (review.json: anywhere else it would empty a building through one wall that is not drawn):
      // those that lie wholly in this square and its margin are decided here, the way the driver decides from the totals
      let more = 0;
      if (opt.grow !== false && rounds < 80) for (const a of expo.values()) {
        const c = cols[a[0]];
        if (carvable.has(a[0]) || !whole(c) || !A.chain.has(c.org.split(':')[1]) || A.never.has(c.org) || a[4] < BARE_MIN || a[4] < a[3] * BARE_PART) continue;
        carvable.add(a[0]); grown.push(a[0]); more++;
      }
      if (!more) break;
    }
    // what stays of the colliders that may give way: their cells that were not carved, as high as what is drawn there
    const keep = [], sky = [];
    for (let i = 0; i < N; i++) {
      if (head[i] < 0 || !inTile(i)) continue;
      for (let e = head[i]; e >= 0; e = next[e]) {
        const k = ent[e] >> 2;
        if (!(ent[e] & 2) || !carvable.has(k) || carveSeen.has(i * 131072 + k)) continue;
        const c = cols[k], r = Math.floor(i / nx), q = i - r * nx;
        let top = -1, firm = -1, exact = -Infinity;
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
          const rr = r + dr, cc = q + dc; if (rr < 0 || cc < 0 || rr >= nz || cc >= nx) continue;
          top = Math.max(top, colTop(rr * nx + cc, Math.max(terr[i], c.y0)));
          firm = Math.max(firm, firmTop(rr * nx + cc, Math.max(terr[i], c.y0)));
          exact = Math.max(exact, lowY[rr * nx + cc]);
        }
        if (top >= 0) {
          let y = y0 + top * BH;
          if (y < terr[i] + 1.2 && exact > terr[i]) y = Math.min(y, exact + 0.02); // a low wall: its own height, not the slab's
          let yf = firm >= 0 ? y0 + firm * BH : null;
          if (yf === null) { if (exact > terr[i] + 0.05) yf = exact + 0.02; } // only something low: a kerb, the soil of a bed
          else if (yf < terr[i] + 1.2 && exact > terr[i]) yf = Math.min(yf, exact + 0.02);
          keep.push(q, r, k, Math.round(Math.min(c.y1, y) * 100), Math.round(terr[i] * 100), yf === null ? FIRM_NONE : Math.round(Math.min(c.y1, yf) * 100));
          continue;
        }
        // nothing is drawn here. Under a roof it is the inside of a building (0: it keeps its height); under the open
        // sky (the middle of a planting bed behind its wall, where the flood does not get) the collider has no reason
        let roofed = zoneOf[i] & 2 ? 25 : 0;
        const b0 = Math.max(0, Math.ceil((terr[i] + HEIGHT - y0) / BH)), b1 = Math.min(NB - 1, Math.floor((c.y1 + 0.3 - y0) / BH));
        for (let dr = -2; dr <= 2 && roofed < 20; dr++) for (let dc = -2; dc <= 2; dc++) {
          const rr = r + dr, cc = q + dc; if (rr < 0 || cc < 0 || rr >= nz || cc >= nx) { roofed++; continue; }
          for (let b = b0; b <= b1; b++) if (bit(VS, rr * nx + cc, b)) { roofed++; break; }
        }
        if (roofed >= 20) keep.push(q, r, k, 0, Math.round(terr[i] * 100), 0);
        else { sky.push(q, r, k); carved[i] = 2; }
      }
    }
    const tEnd = performance.now();
    let reachWant = 0; for (let i = 0; i < N; i++) if (want.nlev[i]) reachWant++;
    const res = { tx, tz, size, pad, nx, nz, x0, z0, y0: +y0.toFixed(2), slabs: NB, meshes, tris, cols: near.length, reachNow, reachWant, waited, ms: [Math.round(tVox - t0), Math.round(tCol - tVox), Math.round(tEnd - tCol)],
      walk: walkOut, inv, wall, carve, keep, keepN: 6, sky, expo: [...expo.values()].filter((a) => a[1]).flatMap((a) => [a[0], a[1], a[2]]), grown, rounds, heap: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : 0 };
    // what the drawn geometry is, for the meshes named in this square (mesh numbers do not last beyond the session)
    const ids = new Set(); for (let i = 5; i < walkOut.length; i += 6) ids.add(walkOut[i]); for (const w of wall) ids.add(w[5]);
    res.who = {}; for (const id of ids) if (id) res.who[id] = A.meshes[id - 1];
    if (opt.png) {
      const cv = A.cv || (A.cv = document.createElement('canvas')); cv.width = nx; cv.height = nz;
      const ctx = cv.getContext('2d'), im = ctx.createImageData(nx, nz), d = im.data;
      const flag = arr('flag', Uint8Array, N, 0);
      for (let k = 0; k < walkOut.length; k += 6) if (!walkOut[k + 4]) flag[walkOut[k + 1] * nx + walkOut[k]] = walkOut[k + 3] >= WALL ? 1 : 3;
      for (let k = 0; k < inv.length; k += 5) flag[inv[k + 1] * nx + inv[k]] = 2;
      for (let i = 0; i < N; i++) {
        setMask(terr[i] + 0.5, terr[i] + 1.7);
        const sol = hit(VS, i), veg = hit(VP, i), blk = blockerAt(i, terr[i]) >= 0;
        let col = nowLev[i] || want.nlev[i] ? [250, 250, 245] : [205, 205, 200];
        if (blk) col = [150, 185, 235];
        if (carved[i]) col = [235, 190, 240];
        if (veg) col = [120, 190, 110];
        if (sol) col = [25, 25, 25];
        if (zoneOf[i] & 1 && !sol) col = [255, 240, 150];
        if (flag[i] === 1) col = [255, 0, 0]; else if (flag[i] === 3) col = [255, 150, 0]; else if (flag[i] === 2) col = [255, 0, 255];
        d[i * 4] = col[0]; d[i * 4 + 1] = col[1]; d[i * 4 + 2] = col[2]; d[i * 4 + 3] = 255;
      }
      ctx.putImageData(im, 0, 0);
      res.png = cv.toDataURL('image/png');
    }
    return res;
  };
  // every collider: [where it came from, x0, z0, x1, z1, y0, y1, polygon or null], from index `from`
  A.colsOut = (from, n) => A.cols.slice(from, from + n).map((c) => [c.org, ...[c.x0, c.z0, c.x1, c.z1, c.y0, c.y1].map((v) => +v.toFixed(3)), c.poly ? Array.from(c.poly, (v) => +v.toFixed(3)) : null]);
  return 'audit loaded';
})()
