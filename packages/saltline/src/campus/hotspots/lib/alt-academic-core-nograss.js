// academic-core: loader `noGrass` polygons for a module's paving, so the near-camera grass tufts stay off walks and plazas.
// segPoly: a rectangle around segment a-b, half width hw, extended hw past both ends (covers the joints of a polyline).
export function segPoly(a, b, hw) {
  const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
  const nx = (-dz / l) * hw, nz = (dx / l) * hw, ex = (dx / l) * hw, ez = (dz / l) * hw;
  return [[a[0] + nx - ex, a[1] + nz - ez], [b[0] + nx + ex, b[1] + nz + ez], [b[0] - nx + ex, b[1] - nz + ez], [a[0] - nx - ex, a[1] - nz - ez]];
}

/** walks: [width, [[x, z]...]][] (or { w, pts }). Returns one quad per segment, half width w / 2 + pad. */
export function walkNoGrass(walks, pad = 0.25, map = (p) => p) {
  const out = [];
  for (const wk of walks) {
    const w = Array.isArray(wk) ? wk[0] : wk.w, pts = (Array.isArray(wk) ? wk[1] : wk.pts).map((p) => map(p));
    for (let k = 1; k < pts.length; k++) out.push(segPoly(pts[k - 1], pts[k], w / 2 + pad));
  }
  return out;
}

/** Record the footprints of thin paving drawn through a Kit (box with height <= maxH, or cap) in the named materials.
 *  Wraps only this Kit instance's box / cap; returns the (live) list of polygons, in the Kit's frame. */
export function trackPaving(K, names, { maxH = 0.12, pad = 0.15 } = {}) {
  const set = new Set(names), out = [];
  const box = K.box.bind(K), cap = K.cap.bind(K);
  K.box = (name, x0, y0, z0, x1, y1, z1, o) => {
    if (set.has(name) && Math.abs(y1 - y0) <= maxH && y1 <= maxH + 0.05) {
      const a = Math.min(x0, x1) - pad, b = Math.max(x0, x1) + pad, c = Math.min(z0, z1) - pad, d = Math.max(z0, z1) + pad;
      out.push([[a, c], [b, c], [b, d], [a, d]]);
    }
    return box(name, x0, y0, z0, x1, y1, z1, o);
  };
  K.cap = (name, ring, y, s) => { if (set.has(name) && y <= maxH) out.push(ring.map((p) => [p[0], p[1]])); return cap(name, ring, y, s); };
  return out;
}
