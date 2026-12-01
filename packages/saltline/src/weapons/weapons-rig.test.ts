// CPU-only checks for the refinement wave: tactical weapon GLBs + rig metadata, the HUD minimap,
// the de-Saltlined strings, the enemies setting and a humanoid bot smoke test. No WebGL, no browser.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { Vector3, MeshBasicMaterial, MeshStandardMaterial, Group } from 'three';
import { computeFit } from './models.js';
import manifest from './weapons.json';
import { createMinimap, bakeStatic, mapLabels, MINIMAP_MODES } from '../game/minimap.js';
import { W5, buildBotRig } from '../game/enemies.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const pkg = path.resolve(here, '../..');
const repo = path.resolve(pkg, '../..');
const pub = path.join(pkg, 'public');
const src = (p: string) => fs.readFileSync(path.join(pkg, p), 'utf8');

async function readGlb(rel: string) {
  const req = createRequire(path.join(repo, 'tools/package.json'));
  const { NodeIO } = req('@gltf-transform/core');
  const doc = await new NodeIO().read(path.join(pub, rel));
  const nodes = doc.getRoot().listNodes();
  const byName: Record<string, any> = {};
  for (const n of nodes) byName[n.getName()] = n;
  return byName;
}

describe('tactical weapon GLBs', () => {
  const W = manifest as any;

  it('M4A1 has separated parts and locators', async () => {
    const n = await readGlb(W.rifle.url);
    for (const k of ['Receiver', 'Handguard', 'Barrel', 'Stock', 'Grip', 'Trigger', 'Sight', 'Magazine', 'Bolt', 'ChargingHandle'])
      expect(n[k], k).toBeTruthy();
    for (const k of ['loc_grip', 'loc_fore', 'loc_mag', 'loc_bolt', 'loc_sight', 'loc_muzzle', 'loc_eject']) expect(n[k], k).toBeTruthy();
    const sight = n.loc_sight.getWorldTranslation();
    const fit = computeFit({}, sight, [0, 0.1, 0]);
    expect(Math.abs(fit.position[0] + sight[0])).toBeLessThan(1e-9);
    // muzzle is forward (-Z) of the grip
    expect(n.loc_muzzle.getWorldTranslation()[2]).toBeLessThan(n.loc_grip.getWorldTranslation()[2]);
  });

  it('pistol has separated slide, magazine, trigger and locators', async () => {
    const n = await readGlb(W.pistol.url);
    for (const k of ['Slide', 'Frame', 'Trigger', 'Magazine']) expect(n[k], k).toBeTruthy();
    for (const k of ['loc_grip', 'loc_fore', 'loc_mag', 'loc_slide', 'loc_sight', 'loc_muzzle', 'loc_eject']) expect(n[k], k).toBeTruthy();
    const s = n.loc_sight.getWorldTranslation();
    expect(Math.abs(computeFit({ scale: 1 }, s, [0, 0, 0]).position[0] + s[0])).toBeLessThan(1e-9);
  });

  it('weapons.json wires magazine / bolt / slide and points at real files', () => {
    expect(W.rifle.magazine).toBe('Magazine');
    expect(W.rifle.bolt).toBeTruthy();
    expect(W.rifle.alignNode).toBe('loc_sight');
    expect(W.pistol.magazine).toBe('Magazine');
    expect(W.pistol.slide).toBe('Slide');
    for (const k of ['rifle', 'pistol']) expect(fs.existsSync(path.join(pub, W[k].url)), W[k].url).toBe(true);
    // the old lab assets stay for the legacy entries
    expect(fs.existsSync(path.join(pub, 'models/lab'))).toBe(true);
  });

  it('ships 2K WebP texture sets', () => {
    for (const g of ['m4a1', 'pistol'])
      for (const m of ['albedo', 'normal', 'orm']) {
        const f = path.join(pub, `models/weapons/${g}_tactical_${m}.webp`);
        const b = fs.readFileSync(f);
        expect(b.toString('ascii', 0, 4)).toBe('RIFF');
        expect(b.toString('ascii', 8, 12)).toBe('WEBP');
        expect(b.length).toBeGreaterThan(50 * 1024);
      }
  });
});

function mockCtx() {
  const noop = () => {};
  const ctx: any = {};
  for (const k of ['save', 'restore', 'beginPath', 'arc', 'fill', 'stroke', 'drawImage', 'fillText', 'strokeText', 'setTransform', 'clearRect', 'fillRect', 'strokeRect', 'moveTo', 'lineTo', 'closePath', 'clip', 'translate', 'rotate', 'scale', 'setLineDash', 'rect', 'quadraticCurveTo', 'ellipse'])
    ctx[k] = noop;
  ctx.measureText = (t: string) => ({ width: String(t).length * 6 });
  return ctx;
}

describe('HUD minimap', () => {
  const zone = JSON.parse(fs.readFileSync(path.join(repo, 'data/zones/hifi-campus.json'), 'utf8'));
  const level = {
    campus: { zone },
    hifi: {
      viewpoints: { list: [{ id: 'belltower', label: 'Bell Tower', c: [0, 0] }, { id: 'walc', label: 'WALC', c: [60, -40] }] },
      arena: { current: { id: 'mall', label: 'Memorial Mall', x: 0, z: 0, radius: 120 } },
    },
  };
  const createCanvas = (w: number, h: number) => ({ width: w, height: h, style: {}, getContext: () => mockCtx() });

  it('bakes the static campus layer and labels landmarks', () => {
    const b = bakeStatic(level, createCanvas);
    expect(b).toBeTruthy();
    expect(b!.s).toBeGreaterThan(0);
    const labels = mapLabels(level).map((l: any) => l.short);
    expect(labels).toContain('BELL');
    expect(labels).toContain('WALC');
  });

  it('draws, cycles radar -> wide -> map -> radar and hides', () => {
    const G: any = {
      level,
      player: { pos: { x: 5, z: 3 }, yaw: 0.7 },
      enemies: { list: [{ alive: true, pos: { x: 20, z: 10 }, type: 'bot' }, { alive: false, pos: { x: 0, z: 0 }, type: 'bot' }] },
    };
    const mm = createMinimap(G, { createCanvas, dpr: 1 });
    expect(MINIMAP_MODES.map((m: any) => m.id)).toEqual(['radar', 'wide', 'map']);
    expect(mm.update(1 / 60)).toBe(true);
    expect(mm.baked).toBeTruthy();
    expect(mm.mode).toBe('radar');
    expect(mm.cycle()).toBe('wide');
    expect(mm.cycle()).toBe('map');
    expect(mm.canvas.width).toBe(460);
    expect(mm.cycle()).toBe('radar');
    mm.setVisible(false);
    expect(mm.update(1 / 60)).toBe(false);
  });
});

describe('de-Saltlined UI and enemies setting', () => {
  it('has no harbour narrative left', () => {
    for (const f of ['src/game/hud.js', 'src/game/loop.js', 'src/game/weapon.js', 'index.html', 'src/modes/index.js'])
      expect(src(f), f).not.toMatch(/Dispatch to you|Overseer|BERTH 4|PORT AUTHORITY|legacy-v8|Hauled out of the water/);
    expect(src('src/game/weapon.js')).toMatch(/FOLKTOWN ARMS/);
    expect(src('src/game/hud.js')).toMatch(/33 Campus Landmarks/);
  });

  it('defaults to bots, keeps machines', () => {
    const hud = src('src/game/hud.js');
    expect(hud).toMatch(/enemies: "bots"/);
    expect(hud).toMatch(/data-e/);
    expect(hud).toMatch(/createMinimap/);
    const en = src('src/game/enemies.js');
    for (const k of ['hound:', 'gull:', 'bot:']) expect(en).toContain(k);
    const modes = src('src/modes/index.js');
    expect(modes).toMatch(/export const ENEMIES/);
    expect(modes).toContain("'bot'");
    expect(modes).toContain("'hound'");
    expect(modes).toContain("'gull'");
  });
});

function mockGame() {
  const events: any[] = [];
  const player = { pos: new Vector3(0, 0, 0), eye: new Vector3(0, 1.6, 0), alive: true, vel: new Vector3(), damage() {} };
  const G: any = {
    params: {},
    scene: new Group(),
    rng: Math.random,
    mats: {
      get: () => new MeshStandardMaterial(),
      emissive: () => new MeshBasicMaterial(),
      label: () => ({ material: new MeshBasicMaterial(), aspect: 3 }),
    },
    events: { emit: (n: string, d: any) => events.push([n, d]), on() {} },
    physics: {
      groundHeight: () => 0,
      lineOfSight: () => true,
      raycast: () => null,
      nav: {
        findPath: (_a: any, b: any) => [b.clone()],
        randomPoint: (p: any, r: number) => p.clone().add(new Vector3(r * 0.5, 0, r * 0.3)),
        isWalkable: () => true,
      },
    },
    combat: { enemyShot: () => true },
    fx: { tracer() {}, muzzleFlash() {}, sparks() {}, debris() {}, smoke() {}, dust() {} },
    player,
    level: null,
  };
  return { G, events };
}

describe('humanoid bot', () => {
  it('builds a ~1.78 m skinned operator', () => {
    const def = buildBotRig();
    const bb = def.geometry.boundingBox;
    expect(bb.max.y - bb.min.y).toBeGreaterThan(1.6);
    expect(bb.max.y - bb.min.y).toBeLessThan(1.95);
  });

  it('spawns, fires bursts, takes a headshot and collapses', async () => {
    const { G, events } = mockGame();
    const E = await W5(G);
    const b = E.spawn('bot', new Vector3(0, 0, 15), { state: 'alert', target: G.player.pos });
    expect(b && b.type).toBe('bot');
    for (let i = 0; i < 600; i++) E.update(1 / 60);
    const fired = events.filter((e) => e[0] === 'enemy:fire' && (!e[1] || !e[1].type || e[1].type === 'bot'));
    expect(fired.length).toBeGreaterThan(1);
    const from = new Vector3(b.headPos.x, b.headPos.y, b.headPos.z - 10);
    const hit = E.raycast(from, new Vector3(0, 0, 1), 100);
    expect(hit && hit.part).toBe('weak');
    b.damage(999, b.pos, new Vector3(0, 0, 1), 'weak');
    for (let i = 0; i < 120; i++) E.update(1 / 60);
    expect(b.alive).toBe(false);
    expect(b.tilt).toBeGreaterThan(1);
  });
});
