// alt/dorms-north Greek row, batch 1 (east): chapter houses and a co-op between Grant St, Northwestern Ave and Vine St.
//   Pi Kappa Phi (way/860826643): two-storey red-brick house with a grey hip roof and a lower east wing (aerial), porch to Grant St.
//   Shoemaker Cooperative (way/860826642): tan-brick L house set at an angle to Northwestern Ave, two hipped ranges.
//   Phi Kappa Tau, 321 Vine St (way/860903228): Tudor Revival house, grey gable roof with cross gables in the aerial.
//   Alpha Chi Sigma, 219 W Fowler Ave (way/558268041): tall three-storey brick house, steep hip, porch to Fowler Ave.
// Massing and roof colour from the aerial (reference/alt/greek/east-aerial-esri.jpg, Esri); heights from the lidar tops. No free
// photos of these four houses were found, so the walls follow the frat-kit look (reference/alt/cov-greek).
import { coverModule, FRAT, FRAT_TUDOR } from './lib/alt-dorms-north-cover.js';

export const ID = 'dn-cover-greek-east';

const specs = [
  { ...FRAT, id: 'way/860826643', name: 'Pi Kappa Phi',
    parts: [
      { rect: [330.5, 53.7, 342.6, 77.3] },
      { rect: [342.4, 56.5, 348.1, 73.6], floors: 2, rise: 2.4, entries: [] },
    ] },
  { ...FRAT, id: 'way/860826642', name: 'Shoemaker Cooperative', wall: 'brickTan', rise: 2.8,
    entries: [{ ...FRAT.entries[0], portico: { w: 4.6, dep: 2.2, cols: 2 } }],
    parts: [
      { ring: [[365.0, 29.4], [374.9, 21.0], [382.4, 29.9], [372.5, 38.3]] },
      { ring: [[372.0, 38.9], [381.2, 31.0], [388.7, 39.8], [379.5, 47.7]], entries: [] },
    ] },
  { ...FRAT_TUDOR, id: 'way/860903228', name: 'Phi Kappa Tau', rise: 4.0,
    parts: [{ rect: [467.8, 75.3, 488.3, 88.6] }] },
  { ...FRAT, id: 'way/558268041', name: 'Alpha Chi Sigma', floors: 3, rise: 4.2,
    entries: [{ ...FRAT.entries[0], portico: { w: 5.2, dep: 2.4, cols: 4 } }] },
];

const M = coverModule({ ID, view: { x: 420, z: 20, yaw: 0 }, specs, clusterR: 170 });
export const lod = M.lod;
export const build = M.build;
