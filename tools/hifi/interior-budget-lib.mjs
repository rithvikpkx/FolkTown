// Pure helpers for tools/hifi/interior-budget.mjs (no browser): the V-INT-022/023 budgets, GPU byte estimates and the
// per-interior verdict. Kept separate so tools/hifi/interior-budget.test.ts can check them without Chrome.

// V-INT-023 (landmark interior) and V-INT-022 (build slice). texMB is not in the vision: 6 interior-specific textures at
// 1024 px RGBA8 with mips is ~25 MB, so 32 MB per interior leaves room for one 2048x1024 atlas but not a pile of them.
export const BUDGET = {
  draws: 40,
  tris: 150_000,
  lights: 8,
  ownTextures: 6, // interior-specific textures (shared kit / world textures are not counted)
  texPx: 1024, // largest side of an interior-specific texture
  texMB: 32, // estimated GPU bytes of interior-specific textures, incl. mips (not a vision number; see above)
  sliceMs: 8, // longest synchronous build slice (build() sync part, lamp + onInterior, longest later slice, tail)
};

// generated room-kit interiors (V-INT-023): per floor shown, 2 described lights per module
export const KIT_BUDGET = { ...BUDGET, draws: 12, tris: 30_000, lights: 2 };

// bytes per texel for the uncompressed formats three.js uploads (RGBA8 unless the texture says otherwise)
const TYPE_BYTES = { 1009: 1, 1010: 1, 1011: 2, 1012: 2, 1013: 4, 1014: 4, 1015: 4, 1016: 2 }; // three.js *Type constants
const FORMAT_CH = {
  1021: 1,
  1022: 3,
  1023: 4,
  1026: 1,
  1027: 1,
  1028: 1,
  1029: 1,
  1030: 2,
  1031: 2,
  1033: 4,
}; // three r180

/**
 * Estimated GPU bytes of one texture source.
 * t: { w, h, depth?, compressedBytes?, mips?: boolean, type?, format?, cube? }
 * compressedBytes (sum of the CompressedTexture mip levels as shipped) wins when set; otherwise w*h*bpp, plus 1/3 for a
 * generated mip chain. RGB is uploaded as RGBA on most drivers, so 3 channels count as 4.
 */
export function texBytes(t) {
  if (t.compressedBytes > 0) return Math.round(t.compressedBytes * (t.cube ? 6 : 1));
  const ch0 = FORMAT_CH[t.format] ?? 4,
    ch = ch0 === 3 ? 4 : ch0;
  const bpp = ch * (TYPE_BYTES[t.type] ?? 1);
  const base =
    Math.max(1, t.w | 0) * Math.max(1, t.h | 0) * Math.max(1, t.depth | 0) * bpp * (t.cube ? 6 : 1);
  return Math.round(t.mips ? (base * 4) / 3 : base);
}

/**
 * Kit textures: a file texture used by more than one campus module is not interior-specific. common.js tex() / shareTex
 * load each url once and hand out clones of one Source, so all users share one GPU texture; a gate run that builds one
 * interior only sees one user and would call it 'own'. list: page texture infos ({ scope, url? }, url relative to
 * public/campus/); users(url) = number of distinct campus modules that name the file (texUsers). 'own' + 2+ -> 'kit'.
 */
export function kitScope(list, users) {
  return list.map((t) => {
    if (t.scope !== 'own' || !t.url) return t;
    const url = String(t.url).split(/[?#]/)[0];
    return url && users(url) > 1 ? { ...t, scope: 'kit' } : t;
  });
}

const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/**
 * users(url) for kitScope, from the campus sources: files = [{ rel, text }] (rel to src/campus, '/' separators).
 * A file names a texture when it holds the url's path (e.g. 'hifi/univ/oak.jpg'), or its file name as a whole word plus
 * its directory ('hifi/univ' then / ' " or `, the dir-constant pattern), comments stripped. Generated files (the KTX2
 * manifest, '// generated' headers) are skipped. Files are grouped into modules: each hotspots/<name>.js entry owns the
 * local files it imports (transitively, not through another entry); a file no entry imports is its own module (world
 * code). users = distinct modules owning a file that names the texture. Unresolvable references count 0 (stay 'own').
 */
export function texUsers(files) {
  const live = files.filter(
    (f) => !/ktx2-manifest/.test(f.rel) && !/^\s*\/\/[^\n]*generated/i.test(f.text),
  );
  const byRel = new Map(live.map((f) => [f.rel, f]));
  const code = new Map(
    live.map((f) => [
      f.rel,
      f.text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:\\'"`])\/\/[^\n]*/g, '$1'),
    ]),
  );
  const dir = (p) => p.split('/').slice(0, -1).join('/');
  const norm = (p) => {
    const out = [];
    for (const s of p.split('/')) s === '..' ? out.pop() : s && s !== '.' && out.push(s);
    return out.join('/');
  };
  const imports = new Map();
  for (const [rel, t] of code) {
    const deps = [];
    for (const m of t.matchAll(/(?:from\s*|import\s*\(\s*|import\s+)['"](\.{1,2}\/[^'"]+)['"]/g)) {
      const p = norm(`${dir(rel)}/${m[1]}`);
      const hit = [p, `${p}.js`, `${p}.mjs`, `${p}.ts`, `${p}/index.js`].find((q) => byRel.has(q));
      if (hit) deps.push(hit);
    }
    imports.set(rel, deps);
  }
  const isEntry = (rel) => /^hotspots\/[^/]+\.(m?js|ts)$/.test(rel);
  const owners = new Map(live.map((f) => [f.rel, new Set()]));
  for (const e of live.map((f) => f.rel).filter(isEntry)) {
    const seen = new Set([e]),
      todo = [e];
    while (todo.length) {
      const r = todo.pop();
      owners.get(r).add(e);
      for (const d of imports.get(r) || [])
        if (!seen.has(d) && !isEntry(d)) {
          seen.add(d);
          todo.push(d);
        }
    }
  }
  for (const [rel, o] of owners) if (!o.size) o.add(rel);
  const cache = new Map();
  return (url) => {
    if (!cache.has(url)) {
      const base = url.split('/').pop(),
        d = dir(url);
      const whole = new RegExp(`(^|[^\\w.-])${reEsc(base)}`),
        inDir = d ? new RegExp(`${reEsc(d)}[/'"\`]`) : null;
      const mods = new Set();
      for (const [rel, t] of code)
        if (t.includes(url) || (inDir && whole.test(t) && inDir.test(t)))
          for (const o of owners.get(rel)) mods.add(o);
      cache.set(url, mods.size);
    }
    return cache.get(url);
  };
}

/** a texture's largest side in px */
export const texSide = (t) => Math.max(t.w | 0, t.h | 0);

export const MB = (b) => Math.round((b / 1048576) * 10) / 10;

/**
 * Verdict for one interior. s (from the page): { lazy, auto, prebuilt, draws, tris, lights, realLights, ownTextures:
 * [{w,h,bytes}], ownTexBytes, slice: [syncMs, lampMs, sliceMs, tailMs], collidersBefore, collidersAfter, failed? }
 * Returns { fails: [{ key, msg, value? }], warns: [string] }; key is what a waiver names (interior-budget-waivers.json),
 * value the measured number a waiver's `max` is compared with.
 */
export function judge(s, budget = BUDGET) {
  const fails = [],
    warns = [];
  const fail = (key, msg, value) => fails.push(value == null ? { key, msg } : { key, msg, value });
  if (s.failed) {
    fail('build', `build failed: ${s.failed}`);
    return { fails, warns };
  }
  if (!s.lazy)
    fail(
      'eager',
      s.auto
        ? 'meshes eager (kit contents adopted by the loader; no interior.build)'
        : 'meshes eager (interior.group handed over; no interior.build)',
    );
  const cb = s.collidersBefore || {},
    ca = s.collidersAfter || {};
  if (!((cb.solids || 0) + (cb.boxes || 0) > 0))
    fail('colliders', 'no eager colliders (solids + boxes = 0 before the build)');
  if (!(cb.interiorBoxes > 0)) warns.push('no interiorBoxes');
  for (const k of ['solids', 'boxes', 'interiorBoxes', 'lights', 'navOpen', 'worldSolids'])
    if ((cb[k] ?? 0) !== (ca[k] ?? 0))
      fail(
        'colliders',
        `build() changed ${k} ${cb[k] ?? 0} -> ${ca[k] ?? 0} (colliders must be eager)`,
      );
  if (s.draws > budget.draws) fail('draws', `draws ${s.draws} > ${budget.draws}`, s.draws);
  if (s.tris > budget.tris) fail('tris', `tris ${s.tris} > ${budget.tris}`, s.tris);
  if (s.lights > budget.lights) fail('lights', `lights ${s.lights} > ${budget.lights}`, s.lights);
  if (s.realLights > 0)
    fail(
      'real-lights',
      `${s.realLights} visible three.js Light object(s) in the group (use lights descriptors)`,
      s.realLights,
    );
  const own = s.ownTextures || [];
  if (own.length > budget.ownTextures)
    fail(
      'tex-count',
      `interior-specific textures ${own.length} > ${budget.ownTextures}`,
      own.length,
    );
  const big = own.filter((t) => texSide(t) > budget.texPx);
  if (big.length)
    fail(
      'tex-px',
      `${big.length} texture(s) over ${budget.texPx} px: ${big
        .slice(0, 3)
        .map((t) => `${t.name || '?'} ${t.w}x${t.h}`)
        .join(', ')}`,
      Math.max(...big.map(texSide)),
    );
  if ((s.ownTexBytes || 0) > budget.texMB * 1048576)
    fail(
      'tex-mb',
      `interior texture memory ~${MB(s.ownTexBytes)} MB > ${budget.texMB} MB`,
      MB(s.ownTexBytes),
    );
  const slice = Math.max(0, ...(s.slice || []).filter((x) => Number.isFinite(x)));
  if (slice > budget.sliceMs)
    fail(
      'slice',
      `build slice ${slice.toFixed(1)} ms > ${budget.sliceMs} ms (sync/lamp/slice/tail/warm ${(s.slice || []).join(' / ')})`,
      +slice.toFixed(1),
    );
  if (s.prebuilt) warns.push('already built before the probe (slice time not measured)');
  return { fails, warns };
}

/**
 * Split fails into live and waived ones. waivers: { name: { key: reason | { max, reason } } }; with `max`, a breach is
 * waived only while its value stays <= max (so a waived interior that gets worse fails again).
 */
export function applyWaivers(name, fails, waivers = {}) {
  const w = waivers[name] || {};
  const ok = (f) => {
    const x = w[f.key];
    if (!x) return false;
    if (typeof x === 'object' && x.max != null && f.value != null) return f.value <= x.max;
    return true;
  };
  const why = (x) => (typeof x === 'object' ? x.reason : x);
  return {
    live: fails.filter((f) => !ok(f)),
    waived: fails.filter(ok).map((f) => ({ ...f, reason: why(w[f.key]) })),
  };
}

/** the waiver --write-waivers records for a breach: its value as the max (timings get 50% headroom; they are noisy) */
export function waiverFor(f, day) {
  const reason = `baseline ${day}: ${f.msg}`;
  if (f.value == null) return reason;
  return { max: f.key === 'slice' ? Math.ceil(f.value * 1.5) : f.value, reason };
}
