// Hotspot: the five new apartment bars at the south-east edge (way/886048184..188, x 716..787, z -1007..-864), coverage pass
// (alt/academic-eng, south list). The ESRI aerial still shows a cleared site, so the form follows the OSM footprints and height
// (top 12, three storeys, flat roof): brick ground floor, light fibre-cement panel above, punched windows on a 3.4 m bay, a
// recessed entry with a small canopy in the middle of each long face, rooftop units. Materials are a guess; coverage bar only.
import { dpModule, dpLod } from './lib/alt-academic-eng-dp-kit.js';

export const ID = 'ae-se-apts';
const WIN = { t: 'punched', bay: 3.4, w: 1.5, h: 1.6, sill: 0.9, reveal: 'white', frame: 'frame' };
const DOORS = {
  'way/886048184': [[751.5, -985.4], [751.0, -1006.3]],
  'way/886048185': [[748.0, -973.0], [750.4, -961.2]],
  'way/886048186': [[749.0, -923.6], [751.4, -936.2]],
  'way/886048187': [[750.0, -911.2], [752.4, -899.2]],
  'way/886048188': [[763.4, -877.3], [752.7, -866.0]],
};
const SPECS = Object.entries(DOORS).map(([id, at], k) => ({
  id, top: 11.4, ph: 0.6, storey: 3.6, ground: 3.6, wall: k % 2 ? 'buff' : 'wpanel', tint: [0.14, 0.16, 0.19], seed: 21 + k,
  win: WIN, faces: () => ({ gwall: 'brick' }),
  doors: at.map((p) => ({ at: p, w: 2.2, h: 2.6, cmat: 'dpanel', cd: 1.8, cw: 4.2 })),
  plinth: { mat: 'precast', h: 0.35 }, cornice: { mat: 'dpanel', h: 0.45, o: 0.12 }, rtu: 3,
}));

export const lod = dpLod(SPECS);
export async function build(G) {
  return dpModule(G, ID, SPECS, { view: { x: 750, z: -930, yaw: 0 }, lod });
}
