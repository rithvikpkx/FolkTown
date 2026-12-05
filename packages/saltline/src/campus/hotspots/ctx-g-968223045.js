// two-storey apartment block off S River Rd (building=apartments), next to way/968223044.
// OSM way/968223045 (unnamed), collider replaced. LiDAR top 10.3 m, hipped shingle roofs over three wings (aerial), red brick.
// Kit: lib/ctx-generic.js on lib/ctx-apt-kit.js. Collider: one solid per drawn mass (replaces the generic ring).
import { useTerrain } from './lib/ctx-apt-kit.js';
import { generic } from './lib/ctx-generic.js';

const RING = [[662,780.9],[661.1,780.3],[652.2,794.2],[664.1,801.9],[661.8,805.6],[674.3,813.6],[682.5,800.8],[672.5,794.4],[675.4,789.8],[674.5,789.3],[680.4,780],[667.8,771.9]];
// the footprint as three overlapping wings, each under its own hip roof (the aerial shows a hipped shingle roof on every wing)
const PARTS = [[[667.8,771.9],[680.4,780],[674.5,789.3],[662,780.9]], [[661.1,780.3],[652.2,794.2],[664.1,801.9],[673,788]], [[661.8,805.6],[674.3,813.6],[682.5,800.8],[670,792.8]]];

export async function build(G) {
  useTerrain(G);
  return generic('ctx-g-968223045', 'way/968223045', RING, { top: 10.3, roof: 'hip', wall: 'red', parts: PARTS, door: [657, 790], seed: 279 });
}
