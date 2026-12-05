// Team world: extra near/far geometry for a ctx-apt-kit building() (porticoes, piers, spires, awnings) without touching the
// context-owned kit. A second g5 kit builds the extras (merged per material); its near and far meshes are moved into the
// building's own near/far groups so they swap with it. Lives in lib/ so the hotspot glob does not register it.
//
//   const h = building(id, { mats: M, ... });
//   return withExtras(h, id, M, (K) => { K.cyl(K.B.stone, x, z, 0.5, 0, 9, 12); ... });
//
// M is the building's mats map ({ name: { m, su, sv } }); the same material objects are reused, so the renderer shares
// programs (one extra draw per material used). The extras never add solids: anything a player could walk into must also be
// in the building's masses (or passed as `solids`, matching drawn geometry).
import { kit } from './g5-farwest-kit.js';

export function withExtras(h, id, M, fn, { solids = [] } = {}) {
  const mats = Object.fromEntries(Object.entries(M).map(([k, v]) => [k, v.m]));
  const K = kit(id + '-x', mats);
  fn(K);
  const x = K.finish({ solids: [], centre: [0, 0], trees: [] });
  const near = h.group.getObjectByName(id + '-near'), far = h.group.getObjectByName(id + '-far');
  const xn = x.group.getObjectByName(id + '-x-near'), xf = x.group.getObjectByName(id + '-x-far');
  for (const c of [...xn.children]) if (c.isMesh) near.add(c);
  for (const c of [...xf.children]) if (c.isMesh) far.add(c);
  const s = h.stats;
  s.tris += x.stats.tris; s.trisFar += x.stats.trisFar; s.draws = near.children.length; s.drawsFar = far.children.length;
  if (solids.length) h.solids = [...h.solids, ...solids];
  return h;
}
