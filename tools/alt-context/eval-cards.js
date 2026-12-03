(() => {
  const G = window.__G, sc = G.render?.scene || G.scene, out = [];
  sc.traverse((m) => {
    if (!m.isInstancedMesh || !m.material?.map || !(m.material.alphaTest > 0)) return;
    const g = m.geometry; g.computeBoundingBox();
    const b = g.boundingBox, im = m.material.map.image, p = [];
    let q = m; while (q) { p.unshift(q.name || q.type); q = q.parent; }
    const mat = new m.matrixWorld.constructor(); if (m.count) m.getMatrixAt(0, mat);
    out.push({ path: p.join('/'), count: m.count, vis: m.visible, verts: g.attributes.position.count, uv: !!g.attributes.uv, col: !!g.attributes.color,
      bb: [b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z].map((v) => +v.toFixed(1)), map: im && [im.width, im.height, im.data && im.data.length],
      a0: im?.data ? Array.from(im.data.slice(0, 8)) : null, aSum: im?.data ? im.data.reduce((s, v, i) => (i % 4 === 3 ? s + (v > 128) : s), 0) : null, inst0: Array.from(mat.elements).slice(12, 15).map((v) => +v.toFixed(1)) });
  });
  const progs = (G.render?.renderer?.info?.programs || []).map((p) => p.name).filter((n) => /card|leaf/i.test(n));
  return JSON.stringify({ cards: out.slice(0, 8), n: out.length, progs });
})()
