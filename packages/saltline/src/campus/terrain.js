// Campus terrain: USGS 3DEP bare-earth heightfield baked by packages/map-tools/src/bake-terrain.py.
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

const flatParam = () => {
  try { return typeof location !== 'undefined' && new URLSearchParams(location.search).get('flat') === '1' } catch { return false }
}

const vexParam = () => {
  try { const v = typeof location !== 'undefined' ? +new URLSearchParams(location.search).get('vex') : 0; return v > 0.5 && v <= 3 ? v : 1 } catch { return 1 }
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
  return { meta, H, heightAt, inset, flatten, x0, z0, x1, z1 }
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
   * base/top shift by the footprint's terrain base, plinth = 2 m skirt below base.
   */
  function liftFootprint(f) {
    if (!f || f.lifted !== undefined) return f
    const b = liftBase(f.id ?? null, f.poly)
    f.base = (f.base || 0) + b
    f.top = (f.top || 0) + b
    f.plinth = flat ? 0 : 2
    f.lifted = b
    return f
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
    for (const l of lv) l.flatten(poly, y, blend)
    footCache.clear()
    if (opts?.paved) flats.push(poly.map((q) => [+q[0], +q[1]]))
  }

  return {
    meta, heights: H, flat, levels: lv.map((l) => l.meta),
    minY: flat ? 0 : meta.minY,
    maxY: flat ? 0 : meta.maxY,
    x0, z0, dx, dz, nx, nz, flats,
    heightAt, normalAt, footprintBaseY, baseFor, liftBase, liftFootprint, flattenPoly,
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
    const hs = await Promise.all(lvs.map((l) => fetchRG16(base + (l.file || 'terrain-rg16.png'), l)))
    // ?vex=k (opt-in, experimental): vertical exaggeration about the Bell Tower datum, applied before any pad flattening
    // so every consumer (heightAt, liftBase, flattenPoly, physics) sees the same scaled field
    const vex = opts.vex ?? vexParam()
    if (vex !== 1) for (const h of hs) for (let i = 0; i < h.length; i++) h[i] *= vex
    const top = { ...lvs[0], blend: meta.blend, datumNAVD88: meta.datumNAVD88, minY: (meta.minY ?? lvs[0].minY) * vex, maxY: (meta.maxY ?? lvs[0].maxY) * vex, vex }
    return createTerrain(top, hs[0], { levels: lvs.slice(1).map((m, i) => ({ meta: m, heights: hs[i + 1] })) })
  } catch (e) {
    console.warn('[terrain] load failed, using flat ground', e)
    return flatTerrain()
  }
}
