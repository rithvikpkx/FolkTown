// Hotspot: Tower Acres fraternity and cooperative houses, coverage batch 5 (alt/academic-eng): the fourteen unnamed OSM house
// footprints between the airport road and the golf course, plus Fairway Cooperative. One parametric spec per footprint: red or
// brown brick, two to four storeys (lidar ridge minus the roof rise), white-trimmed punched windows, a hipped shingle roof over
// the whole ring (lib hipRoof), and a white-columned entrance porch on the longest street-facing side. Coverage bar only.
import { dpModule, dpLod, dpHouse } from './lib/alt-academic-eng-dp-kit.js';

export const ID = 'dp-tower-acres';
const IDS = ['way/301841609', 'way/301841333', 'way/301841601', 'way/301841608', 'way/301841328', 'way/301841602', 'way/301841607', 'way/301841603', 'way/301841331', 'way/301841330', 'way/301841329', 'way/301841256', 'way/301841332', 'way/301841257', 'way/220568267'];
const SPECS = IDS.map((id, k) => dpHouse(id, k));

export const lod = dpLod(SPECS);
export async function build(G) {
  return dpModule(G, ID, SPECS, { view: { x: -940, z: -560, yaw: Math.PI }, lod });
}
