// Debug: load a pose, then list instanced/mesh objects with instances near the camera that are high above ground or big.
// Usage: node tools/alt-context/findinst.mjs x,z [radius]
process.env.DIST ??= 'packages/saltline/dist';
const { sleep, withPage } = await import('../chrome.mjs');
const [x, z] = (process.argv[2] || '-1683,-2131').split(',').map(Number), R = +(process.argv[3] || 40);
process.env.PAGE = `index.html?walk=1&cam=${x},5,${z},${x + 40},2,${z - 30}&fov=70`;
await withPage([], { uncapped: false }, async ({ ev, logs }) => {
  for (let i = 0; i < 400 && !(await ev('window.__ready === true')); i++) await sleep(250);
  await ev(`(() => { const pl = window.__G.player; if (pl && pl.pos) pl.pos.set(${x}, pl.pos.y, ${z}); })()`);
  await sleep(+(process.env.WAIT || 12000));
  console.log(await ev(`(() => { const G = window.__G, sc = G.render?.scene || G.scene, T = G.terrain, out = [];
    const vis = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
    sc.updateMatrixWorld(true);
    sc.traverse((o) => { if (!o.isMesh || !vis(o)) return;
      const path = []; for (let p = o; p && p !== sc; p = p.parent) path.unshift(p.name || p.type);
      const mw = o.matrixWorld.elements;
      if (o.isInstancedMesh) { const A = o.instanceMatrix.array; let hi = 0, big = 0, ex = null;
        for (let i = 0; i < o.count; i++) { const e = A.subarray(i * 16, i * 16 + 16); const px = e[12] + mw[12], py = e[13] + mw[13], pz = e[14] + mw[14];
          if (Math.hypot(px - ${x}, pz - ${z}) > ${R}) continue; const sy = Math.hypot(e[4], e[5], e[6]), sx = Math.hypot(e[0], e[1], e[2]); const g = T.heightAt(px, pz);
          if (py - g > 6) { hi++; ex = ex || [px, py, pz, g, sx, sy].map((v) => +v.toFixed(2)); } if (sy > 3) big++; }
        if (hi || big) out.push(path.join('/') + ' n=' + o.count + ' hi=' + hi + ' big=' + big + ' ex=' + JSON.stringify(ex) + ' mw=' + [mw[0], mw[5], mw[12], mw[13], mw[14]].map((v) => +v.toFixed(2)) + ' mat=' + (o.material.type) + ' vtx=' + o.geometry.attributes.position.count);
      } else if (o.geometry.instanceCount !== undefined && o.geometry.instanceCount !== Infinity) out.push('IBG ' + path.join('/') + ' ic=' + o.geometry.instanceCount);
    });
    return out.join('\\n'); })()`));
  console.log(logs.length ? logs.slice(0, 10) : 'no errors');
});
