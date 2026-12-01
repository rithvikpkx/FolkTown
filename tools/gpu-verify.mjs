#!/usr/bin/env node
// FolkTown deferred GPU verification for the owner's M1 (Metal ANGLE, headless Chrome via tools/chrome.mjs).
// NOT run by CI / cloud agents (they are zero-GPU: see tools/cpu-check.mjs). Run locally:  pnpm verify:gpu
//
//   1. builds Saltline (skip with --no-build), serves packages/saltline/dist;
//   2. scenarios (each in a fresh Chrome): `/` shooter, `/?enemies=machines`, `/?walk=1` — waits for window.__ready, presses
//      DEPLOY, runs a few seconds, records page errors, terrain/sky/probe state, screenshots weapon+HUD;
//   3. hotspot shots via window.__travel(id) (walk + shooter), interior shots inside every hotspot that returns interiorBoxes;
//   4. `?bench=1` FPS: uncapped Chrome (--disable-gpu-vsync), frame counter delta over BENCH_S seconds, shooter + walk;
//   5. writes docs/gpu-verify-report.md (+ tools/shots/gpu-verify/*.png). Exit 1 if a scenario fails to boot or logs errors.
//
// Flags: --no-build  --only=shooter,machines,walk,bench  --hot=walc,union,slayter (hotspot shots)  --bench-s=10
//        HEADFUL=1 shows the window; DPR=2 renders at retina scale.
import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = path.join(ROOT, 'tools/shots/gpu-verify');
const REPORT = path.join(ROOT, 'docs/gpu-verify-report.md');
const argv = process.argv.slice(2);
const flag = (k, d = null) => { const a = argv.find((s) => s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const ONLY = flag('only') ? new Set(flag('only').split(',')) : null;
const want = (k) => !ONLY || ONLY.has(k);
const HOT = (flag('hot') || 'walc,belltower,union,memorial-mall,slayter,mackey,props-statue').split(',').filter(Boolean);
const BENCH_S = +flag('bench-s', 10);

process.env.DIST = 'packages/saltline/dist';
if (!argv.includes('--no-build')) {
  console.log('building @folktown/saltline …');
  execSync('npx -y pnpm@12.18.0 --filter @folktown/saltline build', { cwd: ROOT, stdio: 'inherit' });
}
const { requireDist, sleep, withPage } = await import('./chrome.mjs');
requireDist();
mkdirSync(SHOTS, { recursive: true });

const rows = []; // { scenario, ok, notes, shots: [], fps }
const t0 = Date.now();

async function waitReady(ev, tries = 240) {
  for (let i = 0; i < tries; i++) { if (await ev('window.__ready === true').catch(() => false)) return true; await sleep(250); }
  return false;
}
const deploy = (ev) => ev("[...document.querySelectorAll('button')].find((b) => /deploy|play|start/i.test(b.textContent))?.click(), true");
async function shot(send, name) {
  const png = await send('Page.captureScreenshot', { format: 'png' });
  const file = path.join(SHOTS, name + '.png');
  writeFileSync(file, Buffer.from(png.data, 'base64'));
  return path.relative(path.dirname(REPORT), file);
}
// in-page state probe: terrain, sky/sun, probes, hotspots, player grounding
const STATE = `(() => {
  const G = window.__G || {}, H = window.__hifi || {}, p = G.player, T = G.terrain || H.terrain;
  const sun = G.render && G.render.sun;
  const hot = H.hot || { list: [], failed: [] };
  return {
    frames: window.__frames, fatal: window.__fatal || null, errors: window.__errors || null,
    terrain: T ? { flat: !!T.flat, minY: T.minY, maxY: T.maxY, bell: +T.heightAt(0, 1).toFixed(2), slayter: +T.heightAt(-794, -605).toFixed(2) } : null,
    player: p && p.pos ? { x: +p.pos.x.toFixed(1), y: +p.pos.y.toFixed(2), z: +p.pos.z.toFixed(1), ground: T ? +T.heightAt(p.pos.x, p.pos.z).toFixed(2) : null, onGround: !!p.onGround } : null,
    sun: sun ? { intensity: sun.intensity, color: sun.color && sun.color.getHexString ? sun.color.getHexString() : null } : null,
    probes: (G.campusProbes || []).length,
    hotspots: hot.list.length, failed: hot.failed, interiors: hot.list.filter((l) => (l.interiorBoxes || []).length).map((l) => l.name),
    calls: G.renderer && G.renderer.info ? G.renderer.info.render.calls : null, tris: G.renderer && G.renderer.info ? G.renderer.info.render.triangles : null,
  };
})()`;
const TRAVEL = (id) => `(() => { if (!window.__travel) return false; window.__travel(${JSON.stringify(id)}); return true; })()`;
// teleport inside the first interior box of a hotspot (eye 1.7 m above its floor), looking along its longest axis
const ENTER = (name) => `(() => {
  const G = window.__G, l = (window.__hifi?.hot?.list || []).find((q) => q.name === ${JSON.stringify(name)}); if (!l || !G?.player) return null;
  const b = l.interiorBoxes[0], x = (b.min.x + b.max.x) / 2, z = (b.min.z + b.max.z) / 2;
  G.player.pos.set(x, b.min.y + 0.05, z); if (G.player.vel) G.player.vel.set(0, 0, 0);
  G.player.yaw = (b.max.x - b.min.x) > (b.max.z - b.min.z) ? Math.PI / 2 : 0; if ('pitch' in G.player) G.player.pitch = 0;
  return { x, y: b.min.y, z };
})()`;

async function scenario(key, page, fn, opts = {}) {
  if (!want(key)) return;
  process.env.PAGE = page;
  const row = { scenario: key, page, ok: false, notes: [], shots: [], fps: null, state: null };
  rows.push(row);
  console.log(`\n== ${key}: ${page}`);
  try {
    await withPage([], { uncapped: !!opts.uncapped }, async ({ send, ev, logs }) => {
      const ready = await waitReady(ev);
      if (!ready) { row.notes.push('window.__ready never became true'); row.shots.push(await shot(send, key + '-noboot')); return; }
      await sleep(1500);
      await fn({ send, ev, logs, row });
      row.state = await ev(STATE).catch((e) => ({ error: String(e) }));
      row.errors = [...logs];
      row.ok = !logs.length && !row.state?.fatal && (row.state?.failed || []).length === 0 && !row.notes.some((n) => n.startsWith('FAIL'));
      if (logs.length) row.notes.push(`${logs.length} console error(s): ${logs.slice(0, 3).join(' | ').slice(0, 400)}`);
    });
  } catch (e) {
    row.notes.push('harness error: ' + (e && e.message));
  }
  console.log(row.ok ? '  ok' : '  FAILED', JSON.stringify(row.state), row.notes.join('; '));
}

// ---- 1. shooter `/`
await scenario('shooter', '?', async ({ send, ev, row }) => {
  await deploy(ev); await sleep(5000);
  row.shots.push(await shot(send, 'shooter-weapon-hud'));
  const st = await ev(STATE);
  if (st.terrain && st.player && st.player.onGround && Math.abs(st.player.y - st.player.ground) > 0.6) row.notes.push(`FAIL player feet ${st.player.y} vs terrain ${st.player.ground}`);
  for (const id of HOT.slice(0, 3)) { if (await ev(TRAVEL(id))) { await sleep(2500); row.shots.push(await shot(send, `shooter-hot-${id}`)); } }
});

// ---- 2. `/?enemies=machines`
await scenario('machines', '?enemies=machines', async ({ send, ev, row }) => {
  await deploy(ev); await sleep(8000);
  row.shots.push(await shot(send, 'machines-combat'));
  const n = await ev('(() => { const G = window.__G; const e = G && (G.enemies || G.bots || G.ai?.agents); return Array.isArray(e) ? e.length : e?.size ?? null; })()').catch(() => null);
  row.notes.push(`enemies: ${n}`);
});

// ---- 3. `/?walk=1` hotspots + interiors
await scenario('walk', '?walk=1', async ({ send, ev, row }) => {
  await sleep(2500);
  row.shots.push(await shot(send, 'walk-start'));
  for (const id of HOT) { if (await ev(TRAVEL(id))) { await sleep(3000); row.shots.push(await shot(send, `walk-hot-${id}`)); } }
  const st = await ev(STATE);
  if (!st.interiors.length) row.notes.push('no hotspot returns interiorBoxes yet (enterable interiors arrive in Wave 2)');
  for (const name of st.interiors.slice(0, 6)) {
    const at = await ev(ENTER(name)); if (!at) continue;
    await sleep(2500);
    const p = await ev('(() => { const p = window.__G.player; return { y: p.pos.y, onGround: !!p.onGround }; })()');
    if (p.y < at.y - 0.5) row.notes.push(`FAIL ${name}: fell through the interior floor (y ${p.y.toFixed(2)} < ${at.y.toFixed(2)})`);
    row.shots.push(await shot(send, `walk-interior-${name}`));
  }
});

// ---- 4. ?bench=1 FPS (uncapped)
async function bench(key, page, deployFirst) {
  await scenario(key, page, async ({ send, ev, row }) => {
    if (deployFirst) await deploy(ev);
    await sleep(4000); // shader warm-up / prewarm / probes
    const f0 = await ev('window.__frames'), s0 = Date.now();
    await sleep(BENCH_S * 1000);
    const f1 = await ev('window.__frames'), secs = (Date.now() - s0) / 1000;
    row.fps = +((f1 - f0) / secs).toFixed(1);
    row.notes.push(`${f1 - f0} frames in ${secs.toFixed(1)} s`);
    row.shots.push(await shot(send, key));
  }, { uncapped: true });
}
if (want('bench')) {
  ONLY?.add('bench-shooter'); ONLY?.add('bench-walk');
  await bench('bench-shooter', '?bench=1', true);
  await bench('bench-walk', '?walk=1&bench=1', false);
}

// ---- report
const okAll = rows.length > 0 && rows.every((r) => r.ok);
const md = [
  '# GPU verification report',
  '',
  `Generated by \`tools/gpu-verify.mjs\` on ${new Date().toISOString()} (${process.platform} ${process.arch}, Chrome --use-angle=metal), ${Math.round((Date.now() - t0) / 1000)} s.`,
  '',
  `**Result: ${okAll ? 'PASS' : 'FAIL'}**`,
  '',
  '| Scenario | Page | OK | FPS | Hotspots | Terrain (bell / slayter) | Player y / ground | Sun | Probes | Draw calls / tris | Notes |',
  '|---|---|---|---|---|---|---|---|---|---|---|',
  ...rows.map((r) => {
    const s = r.state || {};
    return `| ${r.scenario} | \`/${r.page}\` | ${r.ok ? '✅' : '❌'} | ${r.fps ?? ''} | ${s.hotspots ?? ''}${s.failed?.length ? ` (failed: ${s.failed.join(', ')})` : ''} | ${s.terrain ? `${s.terrain.bell} / ${s.terrain.slayter}${s.terrain.flat ? ' (flat)' : ''}` : ''} | ${s.player ? `${s.player.y} / ${s.player.ground}` : ''} | ${s.sun ? `${s.sun.intensity?.toFixed?.(2)} #${s.sun.color}` : ''} | ${s.probes ?? ''} | ${s.calls ?? ''} / ${s.tris ?? ''} | ${r.notes.join('; ').replace(/\|/g, '\\|')} |`;
  }),
  '',
  '## Screenshots',
  '',
  ...rows.flatMap((r) => (r.shots.length ? [`### ${r.scenario}`, '', ...r.shots.map((f) => `![${path.basename(f, '.png')}](${f.split(path.sep).join('/')})`), ''] : [])),
  '## Console errors',
  '',
  ...rows.flatMap((r) => (r.errors?.length ? [`- **${r.scenario}**:`, ...r.errors.slice(0, 20).map((e) => `  - \`${String(e).slice(0, 300).replace(/`/g, "'")}\``)] : [])),
  rows.some((r) => r.errors?.length) ? '' : 'None.',
  '',
];
mkdirSync(path.dirname(REPORT), { recursive: true });
writeFileSync(REPORT, md.join('\n'));
console.log(`\n${okAll ? 'gpu-verify PASS' : 'gpu-verify FAIL'} — ${path.relative(ROOT, REPORT)}`);
process.exitCode = okAll ? 0 : 1;
