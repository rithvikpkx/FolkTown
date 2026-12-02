// Debug: grass uniforms vs terrain at a point. Usage: node tools/alt-context/grassdbg.mjs x,z
process.env.DIST ??= 'packages/saltline/dist';
const { sleep, withPage } = await import('../chrome.mjs');
const [x, z] = (process.argv[2] || '-1700,-2200').split(',').map(Number);
process.env.PAGE = `index.html?walk=1&cam=${x},5,${z},${x + 40},2,${z - 30}&fov=70`;
await withPage([], { uncapped: false }, async ({ ev }) => {
  for (let i = 0; i < 400 && !(await ev('window.__ready === true')); i++) await sleep(250);
  await sleep(4000);
  console.log(await ev(`(() => { const G = window.__G, sc = G.render?.scene || G.scene, T = G.terrain; let g = null; sc.traverse((o) => { if (o.name === 'campus_grass') g = o; });
    if (!g) return 'no grass'; g.updateWorldMatrix(true, false); const path = []; for (let p = g; p; p = p.parent) path.push(p.name || p.type);
    const sh = g.material.userData, prog = G.render.renderer.info.programs?.find?.((p) => p.name === 'campus_grass');
    const im = g.material; const out = { path, mw: Array.from(g.matrixWorld.elements).map((v) => +v.toFixed(3)), T: { x0: T.x0, z0: T.z0, dx: T.dx, dz: T.dz, nx: T.nx, nz: T.nz, len: T.heights?.length, flat: T.flat, keys: Object.keys(T) }, h: T.heightAt(${x}, ${z}) };
    const shader = im.__shader; out.cacheKey = im.customProgramCacheKey && im.customProgramCacheKey(); out.onbc = String(im.onBeforeCompile).slice(0, 80);
    out.version = im.version; out.defines = im.defines; out.type = im.type; out.visible = g.visible; out.ic = g.geometry.instanceCount;
    out.prog = (G.render.renderer.info.programs || []).map((p) => p.name + ':' + p.cacheKey?.slice?.(0, 40)).filter((s) => /grass/.test(s));
    return JSON.stringify(out); })()`));
});
