// Hotspot: West Lafayette City Building, Navajo St (alt/academic-eng, coverage list 4), from the ESRI aerial: a flat-roofed
// buff brick civic block, a two-storey west range and a broad one-storey east range, entry on the south. No exterior photos
// used; coverage bar only.
import { dpModule, dpLod } from './lib/alt-academic-eng-dp-kit.js';

export const ID = 'ae-wl-city';
const SPECS = [
  {
    id: 'way/283537870', top: 6.6, ph: 0.6, storey: 3.3, ground: 3.3, wall: 'buff', tint: [0.12, 0.16, 0.2], seed: 121,
    win: { t: 'punched', bay: 3.6, w: 2.0, h: 1.6, sill: 0.9, reveal: 'precast' },
    doors: [{ at: [802.3, -1087.6], w: 3.2, h: 3.0, cmat: 'silver', cd: 3.5, cw: 8, posts: true, pmat: 'precast', walk: [[802, -1076]] }, { at: [855, -1089.9], w: 2.4, h: 2.6, cmat: 'silver', cd: 2.2 }, { at: [768.3, -1097.1], w: 1.2, h: 2.4, cmat: 'dpanel', cd: 1.4, shrubs: false }],
    plinth: { mat: 'precast', h: 0.5 }, cornice: { mat: 'precast', h: 0.45, o: 0.06 }, rtu: 5,
    signs: [{ text: 'CITY OF WEST LAFAYETTE', at: [820, -1087.6], y: 3.8, h: 0.55, o: 0.05 }],
  },
];

export const lod = dpLod(SPECS);
export async function build(G) {
  return dpModule(G, ID, SPECS, { view: { x: 802, z: -1065, yaw: 0 }, lod });
}
