// Combined interior cost along a route (headless Chrome, built dist): flies a tour through every interior module (or ROUTE)
// the way a player would reach them, lazily (no ?interiors=eager): 40 m/s at 30 m between buildings, down to eye height
// 60 m out, walk in at 6 m/s to the first interiorBox centre, a 3 s look round, back out. Every frame's time is recorded
// with what the loader did that frame (interior built / shown, late module installed), so a hitch over 50 ms is pinned to
// the interior whose first show (or build) caused it.
// Memory snapshots (camera parked, after a forced GC; excluded from the frame stats): renderer.info.memory geometries and
// textures, shader programs, JS heap, the scene's live texture/geometry bytes (estimated, incl. mips), and how many
// interiors are built / still attached. Taken at the start, after each interior, back at the start after the lap, and
// again after a second lap (LAPS=2): does memory come back down when you leave (V-INT-025 / V-PERF-028)? does it grow?
// Usage: tools/hifi/ft-lock.sh node tools/hifi/interior-route.mjs
//   env: THROTTLE=4 (CDP Emulation.setCPUThrottlingRate: a ROUGH M1 Air proxy only; the GPU is not throttled)
//        Q=medium  LAPS=1|2  ROUTE=wang,lilly,...  START=x,z  OUT=.scratch/interior-route.json  DIST=...  FLY=40  WALK=6
//        GATE=.scratch/interior-budget.json (deferred modules visited = those with an interior there) or DEFERRED=a,b
//        FAR=x,z (release-check parking spot; default: auto, > 500 m from every toured interior). Parked there before
//        the tour and after each lap: GPU programs / textures / texture MB should come back within 10% (V-PERF-028).
//        CTL=<json of the same route with EXTRA=&interiors=0> also judges GL geometries, net of the world's growth.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { MB, texBytes } from './interior-budget-lib.mjs';

process.env.DIST ??= 'packages/saltline/dist';
const THROTTLE = +process.env.THROTTLE || 1,
  LAPS = +process.env.LAPS || 1,
  FLY = +process.env.FLY || 40,
  WALK = +process.env.WALK || 6;
const START = (process.env.START || '-120,330').split(',').map(Number); // (default: Memorial Mall, by the Union)
process.env.PAGE = `index.html?walk=1&q=${process.env.Q || 'medium'}&noaudio=1&cam=${START[0]},60,${START[1]},${START[0]},0,${START[1] + 100}${process.env.EXTRA || ''}`;
const { sleep, withPage, requireDist } = await import('../chrome.mjs');
requireDist();

function pageSetup() {
  const hot = window.__hifi.hot,
    T = window.__G.terrain;
  const vp = window.__G.level.hifi.viewpoints,
    vps = vp ? [...vp.list, ...vp.places] : [];
  window.__ftTarget = (l) => {
    const b = (l.interiorBoxes || [])[0],
      it = l.interior;
    const x = b ? (b.min.x + b.max.x) / 2 : it.anchor[0],
      z = b ? (b.min.z + b.max.z) / 2 : it.anchor[1];
    const r = it.rect || [x - 10, z - 10, x + 10, z + 10],
      edge = Math.max(r[2] - r[0], r[3] - r[1]) / 2;
    const v = vps.find((q) => q.id === l.name);
    let dx = v ? v.x - x : 0,
      dz = v ? v.z - z : -1;
    const n = Math.hypot(dx, dz) || 1;
    dx /= n;
    dz /= n;
    return {
      name: l.name,
      x,
      z,
      y: b ? b.min.y + 1.7 : T.heightAt(x, z) + 1.7,
      edge,
      dx,
      dz,
      lazy: !!it.build,
    };
  };
  // a deferred (lod.defer) module is only loaded once the camera comes near: aim at its lod centre until then
  window.__ftResolve = (name) => {
    const l = hot.list.find((q) => q.name === name);
    return l ? (l.interior ? window.__ftTarget(l) : { name, none: true }) : null;
  };
  window.__ftStats = () => {
    const r = window.__G.renderer;
    return {
      calls: r.info.render.calls,
      tris: r.info.render.triangles,
      programs: (r.info.programs || []).length,
      geometries: r.info.memory.geometries,
      textures: r.info.memory.textures,
    };
  };
  const loaded = hot.list.filter((l) => l.interior).map(window.__ftTarget);
  const deferred = (hot.deferred || [])
    .filter((d) => d.lod?.centre)
    .map((d) => ({ name: d.name, x: d.lod.centre[0], z: d.lod.centre[1], deferred: true }));
  return [...loaded, ...deferred];
}

// move the camera along waypoints [x, y, z, speed m/s, lookX, lookY, lookZ, holdSeconds?]; one sample per frame
function pageLeg(spec) {
  return new Promise((ok) => {
    const hot = window.__hifi.hot,
      IN = hot.interiors,
      wp = spec.wp;
    const d = [],
      sg = [],
      ev = [];
    let i = 0,
      seg = 0,
      segT = 0,
      last = performance.now(),
      t0 = last;
    let built = IN.built.length,
      shown = IN.shown,
      late = hot.late ? hot.late.built.length : 0,
      fr0 = IN.frees || 0,
      rs0 = IN.restores || 0,
      p0 = window.__ftStats().programs;
    const step = (t) => {
      const dt = t - last;
      last = t;
      if (i > 0) {
        d.push(+dt.toFixed(1));
        sg.push(seg);
        const e = [];
        if (IN.built.length !== built) {
          e.push(`built:${IN.built.slice(built).join('+')}`);
          built = IN.built.length;
        }
        if (IN.shown !== shown) {
          const was = new Set(shown);
          const now = IN.shown.filter((n) => !was.has(n));
          if (now.length) e.push(`shown:${now.join('+')}`);
          shown = IN.shown;
        }
        if ((IN.frees || 0) !== fr0) {
          e.push(`freed+${IN.frees - fr0}`);
          fr0 = IN.frees;
        }
        if ((IN.restores || 0) !== rs0) {
          e.push(`restored+${IN.restores - rs0}`);
          rs0 = IN.restores;
        }
        if (hot.late && hot.late.built.length !== late) {
          e.push(`late:${hot.late.built.slice(late).join('+')}`);
          late = hot.late.built.length;
        }
        const pr = window.__ftStats().programs;
        if (pr !== p0) {
          e.push(`programs+${pr - p0}`);
          p0 = pr;
        }
        if (e.length) ev.push([d.length - 1, e.join(' ')]);
      }
      i++;
      // advance along the polyline
      const a = wp[seg],
        b = wp[seg + 1];
      if (!b) {
        ok({ frames: d, segs: sg, events: ev, seconds: (t - t0) / 1000 });
        return;
      }
      const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
        dur = b[7] ? b[7] : len / (b[3] || 1);
      segT += dt / 1000;
      const k = Math.min(1, segT / (dur || 1e-3));
      const x = a[0] + (b[0] - a[0]) * k,
        y = a[1] + (b[1] - a[1]) * k,
        z = a[2] + (b[2] - a[2]) * k;
      let lx = b[4],
        ly = b[5],
        lz = b[6];
      if (b[7]) {
        const ang = k * Math.PI * 2;
        lx = x + Math.cos(ang) * 10;
        lz = z + Math.sin(ang) * 10;
        ly = y;
      } // hold: look round
      window.__setShot({ cam: [x, y, z, lx, ly, lz].join(','), fov: 70 });
      if (k >= 1) {
        seg++;
        segT = 0;
      }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

function pageMem() {
  const hot = window.__hifi.hot,
    L = hot.list.filter((l) => l.interior);
  const MIP = new Set([1004, 1005, 1007, 1008]),
    tex = new Map(),
    geos = new Set(),
    bufs = new Set();
  let geoBytes = 0;
  window.__G.scene.traverse((o) => {
    if (o.geometry && !geos.has(o.geometry)) {
      geos.add(o.geometry);
      const g = o.geometry;
      for (const a of [...Object.values(g.attributes || {}), g.index].filter(Boolean)) {
        const arr = a.isInterleavedBufferAttribute ? a.data.array : a.array;
        if (arr && !bufs.has(arr)) {
          bufs.add(arr);
          geoBytes += arr.byteLength;
        }
      }
    }
    if (!o.material) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (!m) continue;
      const add = (t) => {
        if (!t?.isTexture) return;
        const src = t.source || {},
          img = src.data || t.image || {};
        const id = src.uuid || t.uuid;
        if (tex.has(id)) return;
        let w = img.naturalWidth || img.width || 0,
          h = img.naturalHeight || img.height || 0,
          cb = 0;
        if (t.isCompressedTexture && t.mipmaps)
          for (const mm of t.mipmaps) cb += mm.data?.byteLength || 0;
        tex.set(id, {
          w,
          h,
          depth: img.depth || 0,
          compressedBytes: cb,
          mips: (t.generateMipmaps && MIP.has(t.minFilter)) || (t.mipmaps && t.mipmaps.length > 1),
          type: t.type,
          format: t.format,
          cube: !!t.isCubeTexture,
        });
      };
      for (const k in m) add(m[k]);
      if (m.uniforms)
        for (const k in m.uniforms) {
          const v = m.uniforms[k]?.value;
          if (Array.isArray(v)) v.forEach(add);
          else add(v);
        }
    }
  });
  let attached = 0;
  for (const l of L) if (l.interior.group?.parent) attached++;
  return {
    ...window.__ftStats(),
    sceneTextures: [...tex.values()],
    sceneGeoBytes: geoBytes,
    sceneGeometries: geos.size,
    built: hot.interiors.built.length,
    attached,
    shown: hot.interiors.shown.length,
    freed: (hot.interiors.freed || []).length,
    frees: hot.interiors.frees || 0,
    restores: hot.interiors.restores || 0,
    freeMsMax: Math.max(0, ...Object.values(hot.interiors.freeMs || {})),
  };
}

const pct = (a, p) => (a.length ? a[Math.min(a.length - 1, Math.floor(a.length * p))] : 0);
function frameStats(frames) {
  const s = frames.slice().sort((a, b) => a - b),
    sum = frames.reduce((a, b) => a + b, 0);
  return {
    frames: frames.length,
    fps: +(frames.length / (sum / 1000 || 1)).toFixed(1),
    p50: pct(s, 0.5),
    p95: pct(s, 0.95),
    p99: pct(s, 0.99),
    worst: s[s.length - 1] || 0,
    over50: frames.filter((x) => x > 50).length,
    over100: frames.filter((x) => x > 100).length,
  };
}

const res = {
  page: process.env.PAGE,
  throttle: THROTTLE,
  laps: LAPS,
  note:
    THROTTLE > 1
      ? `CPU throttled x${THROTTLE} via CDP: a rough proxy for the M1 Air baseline only (GPU, memory bandwidth and thermals are not modelled)`
      : 'unthrottled M5 Pro',
  legs: [],
  snapshots: [],
  hitches: [],
};
await withPage([], { uncapped: true }, async ({ send, ev, logs }) => {
  const evp = async (expression) => {
    const r = await send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (r.exceptionDetails)
      throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false,
  });
  for (let i = 0; i < 720; i++) {
    try {
      if (await ev('window.__ready === true')) break;
    } catch {}
    await sleep(250);
  }
  if (!(await ev('window.__ready === true'))) throw new Error('page never became ready');
  await sleep(5000);
  await send('HeapProfiler.enable');
  if (THROTTLE > 1) await send('Emulation.setCPUThrottlingRate', { rate: THROTTLE });
  let route = await evp(`(${pageSetup})()`);
  // deferred modules: only those the budget gate found an interior in (GATE json), or DEFERRED=a,b
  const gateFile = process.env.GATE || '.scratch/interior-budget.json';
  const withInt = new Set(
    process.env.DEFERRED
      ? process.env.DEFERRED.split(',')
      : existsSync(gateFile)
        ? Object.keys(JSON.parse(readFileSync(gateFile, 'utf8')).modules || {})
        : [],
  );
  route = route.filter((r) => !r.deferred || withInt.has(r.name));
  if (process.env.ROUTE) {
    const want = process.env.ROUTE.split(',');
    route = want.map((n) => route.find((r) => r.name === n)).filter(Boolean);
  }
  // nearest-neighbour tour from START
  const tour = [];
  let at = START;
  const left = route.slice();
  while (left.length) {
    let bi = 0,
      bd = Infinity;
    left.forEach((r, i) => {
      const d = Math.hypot(r.x - at[0], r.z - at[1]);
      if (d < bd) {
        bd = d;
        bi = i;
      }
    });
    const r = left.splice(bi, 1)[0];
    tour.push(r);
    at = [r.x, r.z];
  }
  res.tour = tour.map((r) => r.name);
  console.log(`tour (${tour.length}):`, res.tour.join(' > '), `| ${res.note}`);
  const snap = async (label) => {
    await send('HeapProfiler.collectGarbage');
    await sleep(300);
    const m = await evp(`(${pageMem})()`),
      heap = (await send('Runtime.getHeapUsage')).usedSize;
    const texB = m.sceneTextures.reduce((a, t) => a + texBytes(t), 0);
    const s = {
      label,
      heapMB: MB(heap),
      programs: m.programs,
      gpuGeometries: m.geometries,
      gpuTextures: m.textures,
      sceneTexMB: MB(texB),
      sceneTextures: m.sceneTextures.length,
      sceneGeoMB: MB(m.sceneGeoBytes),
      built: m.built,
      attached: m.attached,
      shown: m.shown,
      freed: m.freed,
      frees: m.frees,
      restores: m.restores,
      freeMsMax: m.freeMsMax,
    };
    res.snapshots.push(s);
    console.log('snap', label.padEnd(24), JSON.stringify(s));
    return s;
  };
  const H = async (x, z) => evp(`window.__G.terrain.heightAt(${x}, ${z})`);
  // FAR: a parking spot over 500 m from every toured interior (and from START), for the release check: V-INT-025 frees
  // built interiors beyond 400 m, so memory parked there should come back to the before-the-tour baseline (V-PERF-028)
  const ax0 = [START[0], ...tour.map((r) => r.x)],
    az0 = [START[1], ...tour.map((r) => r.z)];
  const cx = (Math.min(...ax0) + Math.max(...ax0)) / 2,
    cz = (Math.min(...az0) + Math.max(...az0)) / 2;
  let FAR = process.env.FAR ? process.env.FAR.split(',').map(Number) : null;
  if (!FAR) {
    let best = -1;
    for (let rr = 300; rr <= 3000 && best < 550; rr += 150)
      for (let k = 0; k < 24; k++) {
        const p = [cx + rr * Math.cos((k * Math.PI) / 12), cz + rr * Math.sin((k * Math.PI) / 12)];
        const dmin = Math.min(...ax0.map((x, i) => Math.hypot(x - p[0], az0[i] - p[1])));
        if (dmin > best) {
          best = dmin;
          FAR = p.map(Math.round);
        }
      }
  }
  res.far = FAR;
  const park = async (label, from) => {
    const fy = Math.max((await H(FAR[0], FAR[1])) + 60, from[1]);
    await evp(
      `(${pageLeg})(${JSON.stringify({
        wp: [
          [...from, 0, 0, 0, 0],
          [FAR[0], fy, FAR[1], FLY * 2, cx, 0, cz],
        ],
      })})`,
    );
    await sleep(4000); // frees go one a frame
    await snap(label);
    return [FAR[0], fy, FAR[1]];
  };
  await snap('start');
  let pos = [START[0], (await H(START[0], START[1])) + 30, START[1]];
  pos = await park('far before tour', pos);
  for (let lap = 1; lap <= LAPS; lap++) {
    for (const r0 of tour) {
      let frames = [],
        phases = [],
        events = [],
        seconds = 0,
        r = r0;
      const run = async (wp, names = ['wait']) => {
        const leg = await evp(`(${pageLeg})(${JSON.stringify({ wp })})`);
        events.push(...leg.events.map(([j, e]) => [j + frames.length, e]));
        frames = frames.concat(leg.frames);
        phases = phases.concat(leg.segs.map((s) => names[s] || names[names.length - 1]));
        seconds += leg.seconds;
      };
      if (r0.deferred) {
        r = await evp(`window.__ftResolve(${JSON.stringify(r0.name)})`);
        if (!r) {
          // not loaded yet: fly to its lod centre and give the loader up to 8 s
          const cy = (await H(r0.x, r0.z)) + 30;
          await run([
            [...pos, 0, 0, 0, 0],
            [r0.x, Math.max(cy, pos[1]), r0.z, FLY, r0.x, cy - 30, r0.z + 50],
          ]);
          pos = [r0.x, Math.max(cy, pos[1]), r0.z];
          for (let k = 0; k < 8 && !r; k++) {
            await run([
              [...pos, 0, 0, 0, 0],
              [...pos, 1, 0, 0, 0, 1],
            ]);
            r = await evp(`window.__ftResolve(${JSON.stringify(r0.name)})`);
          }
        }
        if (!r || r.none) {
          console.log(
            `lap ${lap} ${r0.name.padEnd(20)} deferred module ${r ? 'has no interior' : 'did not load'}; skipped`,
          );
          continue;
        }
      }
      const ax = r.x + r.dx * (r.edge + 60),
        az = r.z + r.dz * (r.edge + 60),
        ay = (await H(ax, az)) + 1.7;
      await run(
        [
          [...pos, 0, 0, 0, 0],
          [ax, Math.max(ay + 30, pos[1]), az, FLY, r.x, ay, r.z], // fly over at 30 m
          [ax, ay, az, 8, r.x, r.y, r.z], // down to eye height
          [r.x, r.y, r.z, WALK, r.x - r.dx * 10, r.y, r.z - r.dz * 10], // walk in
          [r.x, r.y, r.z, 1, 0, 0, 0, 3], // look round 3 s
          [ax, ay, az, WALK * 2, ax + r.dx * 10, ay, az + r.dz * 10], // back out
          [ax, ay + 30, az, 8, ax + r.dx * 10, ay + 30, az + r.dz * 10],
        ],
        ['fly', 'descend', 'walk-in', 'inside', 'walk-out', 'climb'],
      );
      const leg = { frames, events, seconds };
      pos = [ax, ay + 30, az];
      const st = frameStats(leg.frames);
      const evAt = (i) =>
        leg.events
          .filter(([j]) => j >= i - 15 && j <= i + 2)
          .map(([, e]) => e)
          .join(' ');
      const hitches = leg.frames
        .map((f, i) => [f, i])
        .filter(([f]) => f > 50)
        .map(([f, i]) => ({
          lap,
          interior: r.name,
          ms: f,
          frame: i,
          phase: phases[i],
          near: evAt(i),
        }));
      res.hitches.push(...hitches);
      res.legs.push({
        lap,
        interior: r.name,
        lazy: r.lazy,
        deferred: !!r0.deferred,
        ...st,
        seconds: +leg.seconds.toFixed(1),
        events: leg.events,
        frameTimes: leg.frames,
      });
      console.log(
        `lap ${lap} ${r.name.padEnd(20)} fps ${st.fps} p50 ${st.p50} p95 ${st.p95} worst ${st.worst} >50:${st.over50} ${hitches
          .slice(0, 3)
          .map((h) => `[${h.ms}ms ${h.phase}${h.near ? ` ${h.near}` : ''}]`)
          .join(' ')}`,
      );
      await snap(`lap${lap} after ${r.name}`);
    }
    // back to the start, then park there (well away from the last interiors) and wait for anything to be released
    const wp = [
      [...pos, 0, 0, 0, 0],
      [START[0], pos[1], START[1], FLY * 2, START[0], 0, START[1] + 100],
    ];
    await evp(`(${pageLeg})(${JSON.stringify({ wp })})`);
    pos = [START[0], pos[1], START[1]];
    await sleep(5000);
    await snap(`lap${lap} back at start`);
    pos = await park(`lap${lap} far`, pos);
  }
  if (THROTTLE > 1) await send('Emulation.setCPUThrottlingRate', { rate: 1 });
  res.errors = logs.slice(0, 20);
});

const all = res.legs.flatMap((l) => l.frameTimes);
res.overall = frameStats(all);
res.byLap = [...new Set(res.legs.map((l) => l.lap))].map((lap) => ({
  lap,
  ...frameStats(res.legs.filter((l) => l.lap === lap).flatMap((l) => l.frameTimes)),
}));
const s0 = res.snapshots[0],
  sEnd = res.snapshots.filter((s) => s.label.includes('back at start') || s.label.includes(' far'));
const f0 = res.snapshots.find((s) => s.label === 'far before tour');
// V-PERF-028 release check: parked far away after each lap vs before the tour, within 10%: programs, GL textures and
// scene texture MB. GL geometries are reported, not judged: the world's own LOD modules keep their buffers after being
// drawn (a `&interiors=0` control run grows the same), so CTL=<that run's json> judges geometries net of the control.
const ctl = process.env.CTL ? JSON.parse(readFileSync(process.env.CTL, 'utf8')) : null;
const ctlGeo = (label) => {
  const r = ctl && (ctl.release || []).find((q) => q.label === label);
  return r ? r.pct.gpuGeometries : null;
};
res.release = f0
  ? res.snapshots
      .filter((s) => /^lap\d+ far$/.test(s.label))
      .map((s) => {
        const d = Object.fromEntries(
          ['programs', 'gpuGeometries', 'gpuTextures', 'sceneTexMB', 'heapMB'].map((k) => [
            k,
            +(((s[k] - f0[k]) / Math.max(1, f0[k])) * 100).toFixed(1),
          ]),
        );
        const cg = ctlGeo(s.label);
        return {
          label: s.label,
          pct: d,
          ctlGeo: cg,
          ok:
            ['programs', 'gpuTextures', 'sceneTexMB'].every((k) => d[k] <= 10) &&
            (cg == null || d.gpuGeometries - cg <= 10),
        };
      })
  : [];
res.memory = {
  start: s0,
  ends: sEnd,
  peak: res.snapshots.reduce(
    (m, s) => ({
      heapMB: Math.max(m.heapMB, s.heapMB),
      sceneTexMB: Math.max(m.sceneTexMB, s.sceneTexMB),
      gpuTextures: Math.max(m.gpuTextures, s.gpuTextures),
      gpuGeometries: Math.max(m.gpuGeometries, s.gpuGeometries),
      programs: Math.max(m.programs, s.programs),
    }),
    { heapMB: 0, sceneTexMB: 0, gpuTextures: 0, gpuGeometries: 0, programs: 0 },
  ),
};
console.log(
  '\noverall',
  JSON.stringify(res.overall),
  '| by lap',
  JSON.stringify(
    res.byLap.map((b) => ({
      lap: b.lap,
      p50: b.p50,
      p95: b.p95,
      worst: b.worst,
      over50: b.over50,
    })),
  ),
);
console.log('memory start', JSON.stringify(s0));
for (const e of sEnd) console.log('memory end  ', JSON.stringify(e));
for (const r of res.release)
  console.log(
    `release ${r.label} vs far before tour (%):`,
    JSON.stringify(r.pct),
    r.ctlGeo == null ? '(geometries not judged: no CTL)' : `(control geometries ${r.ctlGeo}%)`,
    r.ok ? 'OK (<=10%)' : 'NOT RELEASED',
  );
console.log(
  'hitches > 50 ms:',
  res.hitches.length,
  '| worst:',
  res.hitches
    .slice()
    .sort((a, b) => b.ms - a.ms)
    .slice(0, 8)
    .map((h) => `L${h.lap} ${h.interior}/${h.phase} ${h.ms}ms ${h.near}`)
    .join(' ; '),
);
console.log(res.note);
if (res.errors?.length) console.log('page errors:', res.errors.slice(0, 5).join(' | '));
const file = process.env.OUT || '.scratch/interior-route.json';
mkdirSync(dirname(file), { recursive: true });
writeFileSync(file, JSON.stringify(res));
console.log('wrote', file);
