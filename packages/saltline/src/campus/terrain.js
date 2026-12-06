// Campus terrain: USGS 3DEP bare-earth heightfield baked by packages/map-tools/src/alt-bake-terrain.py.
// terrain.json = { x0, z0, dx, dz, nx, nz, minY, maxY }; terrain-rg16.png packs a 16-bit height per
// grid node (R = hi byte, G = lo byte, linear over [minY, maxY]). Node (i, j) is world
// (x0 + i*dx, z0 + j*dz); image column i, row j. Heights are metres relative to the Bell Tower plaza.
//
//   const terrain = await loadTerrain(base)                 // browser (canvas getImageData)
//   const terrain = createTerrain(meta, float32Heights)      // Node / tests (raw injection)
//   const terrain = flatTerrain()                            // ?flat=1 or load failure
//
// All consumers call terrain.heightAt(x, z); a flat terrain returns 0 everywhere so the old flat
// campus behaviour is unchanged.

import { isGzipped, unpackH16 } from './terrain-pack.js'

const flatParam = () => {
  try { return typeof location !== 'undefined' && new URLSearchParams(location.search).get('flat') === '1' } catch { return false }
}
// ?terrain=png reads the heights from the PNG even when terrain.json names a pack (for comparing the two)
const pngParam = () => {
  try { return typeof location !== 'undefined' && new URLSearchParams(location.search).get('terrain') === 'png' } catch { return false }
}

// Vertical exaggeration of the land form (owner decision 2 Dec 2026): 1.5 by default so the climbs to Mackey, Ross-Ade and
// Slayter read from street level; ?vex=1 is the true-scale opt-out, ?vex=k (0.5 < k <= 3) any other factor.
export const VEX_DEFAULT = 1.5
const vexParam = () => {
  try {
    const s = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('vex') : null
    if (s == null || s === '') return VEX_DEFAULT
    const v = +s; return v > 0.5 && v <= 3 ? v : VEX_DEFAULT
  } catch { return VEX_DEFAULT }
}

/**
 * Exaggerate the land form in place: h += (vex - 1) * lowpass(h). Only relief wider than ~50 m (hills, street grades,
 * the Wabash bluff) is scaled; short features (berms against the stadium stands, ditches, curbs, DEM noise) keep their
 * real height on top, so structures built to real dimensions still meet their own earthworks. About the Bell Tower datum
 * (y 0). Low pass = block mean on a ~8 m grid, three box passes per axis (radius ~24 m), bilinear back onto the level.
 */
export function exaggerate(m, h, vex, R = 24) {
  if (!(vex !== 1)) return
  const { nx, nz } = m, f = Math.max(1, Math.round(8 / m.dx)), cx = Math.ceil(nx / f), cz = Math.ceil(nz / f)
  const S = new Float32Array(cx * cz), N = new Float32Array(cx * cz)
  for (let j = 0; j < nz; j++) { const J = ((j / f) | 0) * cx; for (let i = 0; i < nx; i++) { const k = J + ((i / f) | 0); S[k] += h[j * nx + i]; N[k]++ } }
  for (let k = 0; k < S.length; k++) S[k] /= N[k] || 1
  const r = Math.max(1, Math.round(R / (f * m.dx))), tmp = new Float32Array(Math.max(cx, cz))
  const pass = (n, stride, count, step) => { // box blur of `count` lines of n samples, clamped edges
    for (let l = 0; l < count; l++) {
      const o = l * step
      for (let a = 0; a < n; a++) tmp[a] = S[o + a * stride]
      let acc = 0
      for (let a = -r; a <= r; a++) acc += tmp[Math.min(n - 1, Math.max(0, a))]
      for (let a = 0; a < n; a++) {
        S[o + a * stride] = acc / (2 * r + 1)
        acc += tmp[Math.min(n - 1, a + r + 1)] - tmp[Math.max(0, a - r)]
      }
    }
  }
  for (let p = 0; p < 3; p++) { pass(cx, 1, cz, cx); pass(cz, cx, cx, 1) }
  const g = vex - 1, c = (f - 1) / 2
  for (let j = 0; j < nz; j++) {
    let v = (j - c) / f; if (v < 0) v = 0; else if (v > cz - 1) v = cz - 1
    const J = Math.min(cz - 2, v | 0), tz = cz > 1 ? v - J : 0, J1 = Math.min(cz - 1, J + 1)
    for (let i = 0; i < nx; i++) {
      let u = (i - c) / f; if (u < 0) u = 0; else if (u > cx - 1) u = cx - 1
      const I = Math.min(cx - 2, u | 0), tx = cx > 1 ? u - I : 0, I1 = Math.min(cx - 1, I + 1)
      const a = S[J * cx + I] + (S[J * cx + I1] - S[J * cx + I]) * tx, b = S[J1 * cx + I] + (S[J1 * cx + I1] - S[J1 * cx + I]) * tx
      h[j * nx + i] += g * (a + (b - a) * tz)
    }
  }
}

function median(a) {
  if (!a.length) return 0
  const s = Float64Array.from(a).sort()
  const m = s.length >> 1
  return s.length & 1 ? s[m] : 0.5 * (s[m - 1] + s[m])
}

/** Decode RG16 pixels (RGBA Uint8 array, width nx, height nz) into Float32 heights. */
export function decodeRG16(rgba, meta, channels = 4) {
  const n = meta.nx * meta.nz
  const out = new Float32Array(n)
  const span = (meta.maxY - meta.minY) / 65535
  for (let i = 0; i < n; i++) {
    const p = i * channels
    out[i] = meta.minY + ((rgba[p] << 8) | rgba[p + 1]) * span
  }
  return out
}

/** 16-bit heights (as unpackH16 returns them) into the same Float32 heights `decodeRG16` gives for the PNG's pixels. */
export function heightsFromU16(values, meta) {
  const n = meta.nx * meta.nz
  const out = new Float32Array(n)
  const span = (meta.maxY - meta.minY) / 65535
  for (let i = 0; i < n; i++) out[i] = meta.minY + values[i] * span
  return out
}

/** Bilinear sampler + in-place flatten over one regular grid level (heights row-major, nz rows of nx). */
function gridLevel(meta, H) {
  const { x0, z0, dx, dz, nx, nz } = meta
  const idx = 1 / dx, idz = 1 / dz
  const x1 = x0 + (nx - 1) * dx, z1 = z0 + (nz - 1) * dz
  function heightAt(x, z) {
    let fx = (x - x0) * idx, fz = (z - z0) * idz
    if (!(fx > 0)) fx = 0; else if (fx > nx - 1) fx = nx - 1
    if (!(fz > 0)) fz = 0; else if (fz > nz - 1) fz = nz - 1
    let i = fx | 0, j = fz | 0
    if (i > nx - 2) i = nx - 2
    if (j > nz - 2) j = nz - 2
    const tx = fx - i, tz = fz - j
    const k = j * nx + i
    const a = H[k] + (H[k + 1] - H[k]) * tx
    const b = H[k + nx] + (H[k + nx + 1] - H[k + nx]) * tx
    return a + (b - a) * tz
  }
  /** distance (m) from (x, z) to the nearest edge of this level, negative outside */
  function inset(x, z) { return Math.min(x - x0, x1 - x, z - z0, z1 - z) }
  function flatten(poly, y, blend) {
    let x0p = Infinity, x1p = -Infinity, z0p = Infinity, z1p = -Infinity
    for (const [px, pz] of poly) { x0p = Math.min(x0p, px); x1p = Math.max(x1p, px); z0p = Math.min(z0p, pz); z1p = Math.max(z1p, pz) }
    const i0 = Math.max(0, Math.floor((x0p - blend - x0) * idx)), i1 = Math.min(nx - 1, Math.ceil((x1p + blend - x0) * idx))
    const j0 = Math.max(0, Math.floor((z0p - blend - z0) * idz)), j1 = Math.min(nz - 1, Math.ceil((z1p + blend - z0) * idz))
    for (let j = j0; j <= j1; j++) {
      const pz = z0 + j * dz
      for (let i = i0; i <= i1; i++) {
        const px = x0 + i * dx
        let inside = false, d2 = Infinity
        for (let a = 0, b = poly.length - 1; a < poly.length; b = a++) {
          const ax = poly[a][0], az = poly[a][1], bx = poly[b][0], bz = poly[b][1]
          if ((az > pz) !== (bz > pz) && px < ((bx - ax) * (pz - az)) / (bz - az) + ax) inside = !inside
          const ex = bx - ax, ez = bz - az, L = ex * ex + ez * ez
          const t = L ? Math.max(0, Math.min(1, ((px - ax) * ex + (pz - az) * ez) / L)) : 0
          const qx = ax + ex * t - px, qz = az + ez * t - pz
          d2 = Math.min(d2, qx * qx + qz * qz)
        }
        let w = 1
        if (!inside) { const t = 1 - Math.sqrt(d2) / blend; if (t <= 0) continue; w = t * t * (3 - 2 * t) }
        const k = j * nx + i
        H[k] = H[k] * (1 - w) + y * w
      }
    }
  }
  /** copy of the heights at every grid point inside bb [x0, z0, x1, z1] (index -> height), for hidden sinks */
  function snapshot(bb) {
    const over = new Map()
    const i0 = Math.max(0, Math.floor((bb[0] - x0) * idx)), i1 = Math.min(nx - 1, Math.ceil((bb[2] - x0) * idx))
    const j0 = Math.max(0, Math.floor((bb[1] - z0) * idz)), j1 = Math.min(nz - 1, Math.ceil((bb[3] - z0) * idz))
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * nx + i; if (!over.has(k)) over.set(k, H[k]) }
    return over
  }
  /** heightAt with some grid points replaced by `over` (index -> height) */
  function heightOver(x, z, over) {
    let fx = (x - x0) * idx, fz = (z - z0) * idz
    if (!(fx > 0)) fx = 0; else if (fx > nx - 1) fx = nx - 1
    if (!(fz > 0)) fz = 0; else if (fz > nz - 1) fz = nz - 1
    let i = fx | 0, j = fz | 0
    if (i > nx - 2) i = nx - 2
    if (j > nz - 2) j = nz - 2
    const tx = fx - i, tz = fz - j
    const k = j * nx + i, g = (q) => { const v = over.get(q); return v === undefined ? H[q] : v }
    const a = g(k) + (g(k + 1) - g(k)) * tx
    const b = g(k + nx) + (g(k + nx + 1) - g(k + nx)) * tx
    return a + (b - a) * tz
  }
  return { meta, H, heightAt, inset, flatten, snapshot, heightOver, x0, z0, x1, z1 }
}

/**
 * Build a terrain sampler from metadata + Float32 heights (row-major, nz rows of nx).
 * `opts.flat` forces heightAt() === 0 (used by ?flat=1).
 * `opts.levels` = [{ meta, heights }, ...] coarser levels (finest first after this one): outside a finer level the
 * next coarser one answers, blended (smoothstep) over `meta.blend` m inside the finer level's edge.
 */
export function createTerrain(meta, heights, opts = {}) {
  const { x0, z0, dx, dz, nx, nz } = meta
  const flat = !!opts.flat || !heights
  const H = heights
  const lv = flat ? [] : [gridLevel(meta, H), ...(opts.levels || []).map((l) => gridLevel(l.meta, l.heights))]
  const blend = meta.blend || 60
  const footCache = new Map()

  function heightAt(x, z) {
    if (flat) return 0
    // finest level that contains the point; blend toward the next one near its edge
    for (let i = 0; i < lv.length - 1; i++) {
      const e = lv[i].inset(x, z)
      if (e <= 0) continue
      const h = lv[i].heightAt(x, z)
      if (e >= blend) return h
      const t = e / blend, w = t * t * (3 - 2 * t)
      return lv[i + 1].heightAt(x, z) * (1 - w) + h * w
    }
    return lv[lv.length - 1].heightAt(x, z)
  }

  // Hidden sinks (flattenPoly opts.hidden): the heights physics and walk mode read (heightAt) go down, but the rendered
  // ground (renderHeightAt: ground.js vertices, normals, relief tint) keeps the heights from before the sink, so an
  // underground room can be dug out under a lawn the module covers with roof-slab colliders. With no hidden sink,
  // renderHeightAt is heightAt.
  const hidden = [] // { bb: [x0, z0, x1, z1] (touched grid points + one cell), over: per-level Map index -> height }
  function renderHeightAt(x, z) {
    if (flat || !hidden.length) return heightAt(x, z)
    let hit = null
    for (const s of hidden) if (x >= s.bb[0] && x <= s.bb[2] && z >= s.bb[1] && z <= s.bb[3]) { hit = s; break }
    if (!hit) return heightAt(x, z)
    const at = (i) => lv[i].heightOver(x, z, hit.over[i])
    for (let i = 0; i < lv.length - 1; i++) {
      const e = lv[i].inset(x, z)
      if (e <= 0) continue
      const h = at(i)
      if (e >= blend) return h
      const t = e / blend, w = t * t * (3 - 2 * t)
      return at(i + 1) * (1 - w) + h * w
    }
    return at(lv.length - 1)
  }

  function normalAt(x, z, out) {
    const e = flat ? 1 : Math.min(dx, dz)
    const hx = heightAt(x + e, z) - heightAt(x - e, z)
    const hz = heightAt(x, z + e) - heightAt(x, z - e)
    let nxv = -hx, nyv = 2 * e, nzv = -hz
    const l = Math.hypot(nxv, nyv, nzv) || 1
    nxv /= l; nyv /= l; nzv /= l
    if (out) {
      if (typeof out.set === 'function') out.set(nxv, nyv, nzv)
      else { out.x = nxv; out.y = nyv; out.z = nzv }
      return out
    }
    return { x: nxv, y: nyv, z: nzv }
  }

  /** Median terrain height around a polygon ([[x,z]...] or flat [x,z,x,z...]); samples vertices + edges every ~2 m. */
  function footprintBaseY(poly) {
    if (flat || !poly || !poly.length) return 0
    const pts = Array.isArray(poly[0]) ? poly : (() => { const p = []; for (let i = 0; i + 1 < poly.length; i += 2) p.push([poly[i], poly[i + 1]]); return p })()
    const s = []
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length]
      const L = Math.hypot(b[0] - a[0], b[1] - a[1])
      const n = Math.max(1, Math.min(64, Math.floor(L / 2)))
      for (let k = 0; k < n; k++) { const t = k / n; s.push(heightAt(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)) }
    }
    return median(s)
  }

  /** Cached footprintBaseY keyed by an id (footprints are shared by facades/farlayer/roofs/collision). */
  function baseFor(id, poly) {
    if (id == null) return footprintBaseY(poly)
    let v = footCache.get(id)
    if (v === undefined) { v = footprintBaseY(poly); footCache.set(id, v) }
    return v
  }

  /** Terrain base a footprint id was (or will be) lifted by; memoised for the level, unaffected by later flattenPoly. */
  const liftCache = new Map()
  function liftBase(id, poly) {
    if (flat) return 0
    if (id == null) return footprintBaseY(poly)
    let v = liftCache.get(id)
    if (v === undefined) { v = baseFor(id, poly); liftCache.set(id, v) }
    return v
  }

  /**
   * Idempotently lift a campus footprint ({ poly (flat [x,z...]), base, top }) onto the terrain:
   * base/top shift by the footprint's terrain base, plinth = skirt below base down to the lowest terrain on the outline
   * (at least 2 m, at most 14 m), so the downhill side of a building on a slope never floats.
   */
  function liftFootprint(f) {
    if (!f || f.lifted !== undefined) return f
    const b = liftBase(f.id ?? null, f.poly)
    f.base = (f.base || 0) + b
    f.top = (f.top || 0) + b
    f.plinth = flat ? 0 : Math.min(14, Math.max(2, b - footprintMinY(f.poly) + 0.4))
    f.lifted = b
    return f
  }

  /** Lowest terrain height on a polygon outline (same sampling as footprintBaseY). */
  function footprintMinY(poly) {
    if (flat || !poly || !poly.length) return 0
    const flatPts = !Array.isArray(poly[0]), n = flatPts ? poly.length >> 1 : poly.length
    const P = (i) => (flatPts ? [poly[2 * i], poly[2 * i + 1]] : poly[i])
    let m = Infinity
    for (let i = 0; i < n; i++) {
      const a = P(i), b = P((i + 1) % n), L = Math.hypot(b[0] - a[0], b[1] - a[1])
      const k = Math.max(1, Math.min(64, Math.floor(L / 2)))
      for (let s = 0; s < k; s++) { const t = s / k, y = heightAt(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t); if (y < m) m = y }
    }
    return m
  }

  /**
   * Flatten the heightfield under a polygon ([[x,z]...]) to `y`, blended (smoothstep) over `blend` m outside it.
   * Used at level build for hotspot pads so their ground meets the terrain flush. Clears the footprint cache.
   * `opts.paved` records the polygon in `flats` (plaza/forecourt pads: the grass tufts stay off them). Not the default, since
   * many pads (quads, sports fields, the loader's bbox flattens) are lawn.
   */
  const flats = []
  function flattenPoly(poly, y, blend = 4, opts) {
    if (flat || !poly || poly.length < 3 || !isFinite(y)) return
    if (opts?.hidden) { // remember the visual heights of every grid point this flatten can touch (see renderHeightAt)
      let bx0 = Infinity, bz0 = Infinity, bx1 = -Infinity, bz1 = -Infinity
      for (const [px, pz] of poly) { bx0 = Math.min(bx0, px); bz0 = Math.min(bz0, pz); bx1 = Math.max(bx1, px); bz1 = Math.max(bz1, pz) }
      const bbOf = (l) => { const m = blend + Math.max(l.meta.dx, l.meta.dz) + 0.01; return [bx0 - m, bz0 - m, bx1 + m, bz1 + m] }
      const bbs = lv.map(bbOf), bb = [Math.min(...bbs.map((b) => b[0])), Math.min(...bbs.map((b) => b[1])), Math.max(...bbs.map((b) => b[2])), Math.max(...bbs.map((b) => b[3]))]
      const over = lv.map((l, i) => l.snapshot(bbs[i]))
      for (const l of lv) l.flatten(poly, y, blend)
      lv.forEach((l, i) => { for (const [k, v] of over[i]) if (l.H[k] === v) over[i].delete(k) }) // keep only the points that sank
      // opts.holes: [[x0, z0, x1, z1], ...] rects where the rendered ground is cut away (ground.js discards those
      // fragments) so a stair void the module walls in opens into the room below
      hidden.push({ bb, over, holes: (opts.holes || []).map((r) => r.map(Number)) })
    } else for (const l of lv) l.flatten(poly, y, blend)
    footCache.clear()
    if (opts?.paved) flats.push(poly.map((q) => [+q[0], +q[1]]))
  }

  return {
    meta, heights: H, flat, levels: lv.map((l) => l.meta),
    grids: lv.map((l) => ({ meta: l.meta, H: l.H })), // writable height grids, finest first (road grading); call invalidate() after
    invalidate() { footCache.clear() },
    minY: flat ? 0 : meta.minY,
    maxY: flat ? 0 : meta.maxY,
    x0, z0, dx, dz, nx, nz, flats,
    heightAt, normalAt, footprintBaseY, footprintMinY, baseFor, liftBase, liftFootprint, flattenPoly,
    renderHeightAt, hidden,
  }
}

export function flatTerrain() {
  return createTerrain({ x0: 0, z0: 0, dx: 1, dz: 1, nx: 2, nz: 2, minY: 0, maxY: 0 }, null, { flat: true })
}

async function fetchRG16(url, meta) {
  let img
  if (typeof createImageBitmap === 'function') {
    // colorSpaceConversion 'none': the packed 16-bit bytes must reach getImageData untouched by colour management
    const blob = await (await fetch(url)).blob()
    img = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
  } else {
    img = new Image()
    img.decoding = 'async'
    img.src = url
    await (img.decode ? img.decode() : new Promise((res, rej) => { img.onload = res; img.onerror = rej }))
  }
  const cv = document.createElement('canvas')
  cv.width = meta.nx; cv.height = meta.nz
  const ctx = cv.getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' })
  ctx.drawImage(img, 0, 0)
  const px = ctx.getImageData(0, 0, meta.nx, meta.nz).data
  if (img.close) img.close()
  return decodeRG16(px, meta, 4)
}

/** The packed heights of a level (terrain-pack.js): a third smaller than the PNG, and the same numbers. */
async function fetchPacked(url, meta) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  let bytes = new Uint8Array(await res.arrayBuffer())
  if (isGzipped(bytes)) bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
  return heightsFromU16(unpackH16(bytes, meta.nx, meta.nz), meta)
}

/** One level's heights: from its pack when terrain.json names one (`?terrain=png` reads the PNG anyway), else from the PNG. */
async function fetchLevel(base, l) {
  if (l.pack && typeof DecompressionStream === 'function' && !pngParam()) {
    try {
      return await fetchPacked(base + l.pack, l)
    } catch (e) {
      console.warn('[terrain] the packed heights failed, reading the PNG', e)
    }
  }
  return fetchRG16(base + (l.file || 'terrain-rg16.png'), l)
}

/**
 * Browser loader: `base` is the public URL prefix of the hifi folder (e.g. `${BASE_URL}campus/hifi/`).
 * terrain.json may carry `levels: [{ x0, z0, dx, dz, nx, nz, minY, maxY, file }, ...]` (finest first, e.g. a 2 m
 * campus grid inside a 12 m ring); the top-level fields mirror level 0 for old readers.
 */
export async function loadTerrain(base, opts = {}) {
  if (opts.flat ?? flatParam()) return flatTerrain()
  try {
    const meta = await (await fetch(base + 'terrain.json')).json()
    const lvs = meta.levels?.length ? meta.levels : [{ ...meta, file: 'terrain-rg16.png' }]
    const hs = await Promise.all(lvs.map((l) => fetchLevel(base, l)))
    // vertical exaggeration of the land form (default VEX_DEFAULT, ?vex=1 true scale), applied before any pad flattening
    // so every consumer (heightAt, liftBase, flattenPoly, physics, minimap) sees the same field
    const vex = opts.vex ?? vexParam()
    let minY = Infinity, maxY = -Infinity
    lvs.forEach((l, i) => { exaggerate(l, hs[i], vex); if (vex !== 1) { const h = hs[i]; for (let k = 0; k < h.length; k++) { const v = h[k]; if (v < minY) minY = v; if (v > maxY) maxY = v } } })
    if (vex === 1) { minY = meta.minY ?? lvs[0].minY; maxY = meta.maxY ?? lvs[0].maxY }
    const top = { ...lvs[0], blend: meta.blend, datumNAVD88: meta.datumNAVD88, minY, maxY, vex }
    return createTerrain(top, hs[0], { levels: lvs.slice(1).map((m, i) => ({ meta: m, heights: hs[i + 1] })) })
  } catch (e) {
    console.warn('[terrain] load failed, using flat ground', e)
    return flatTerrain()
  }
}
