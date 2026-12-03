// Hand fixes (world team) where the OSM bake misses real pavement, each checked against a photo.
//   areaFixes(zone)   pushes extra ground areas (read by ground.getMask like the hotspots' plaza pads)
//   fixProps(terrain) small draped geometry that goes with them (painted curbs), one merged mesh
import { BufferGeometry, Float32BufferAttribute, Mesh, MeshStandardMaterial } from 'three';

const SRC = 'world-fix';

// SW of Mackey (reference/alt/mackey/commons-mackey-02.jpg, taken from about (-219, -594) on the corner of Wooden Dr and the
// arena service road): the apron between the Wooden Dr east sidewalk (x -215.6) and the Lambert lot is asphalt, flush with
// the service road (z -602.8), and the zebra runs across it; the photographer's corner west of the sidewalk is one broad
// concrete pad (not lawn), edged on its road sides by a yellow-painted curb that runs east along the service road's south
// edge and turns south (r ~3 m) down the sidewalk's east edge, where the asphalt apron meets it
const CORNER = arcLine([[-214.75, -594.0], [-214.75, -597.3]], [-217.75, -597.3], 3, 0, Math.PI / 2, 8);
const AREAS = [
  { kind: 'road', id: SRC + '/mackey-sw-apron', poly: [[-214.7, -595.9], [-211.5, -595.9], [-208.8, -594.7], [-204.2, -594.7], [-201.0, -602.5], [-212.0, -602.8], [-217.75, -602.8], [-217.75, -600.25], [-216.6, -600.0], [-215.6, -599.35], [-214.95, -598.4], [-214.7, -597.3]] },
  // west edge on the Wooden Dr cycleway's east edge (OSM way 1315532360, 2.6 m: (-219.3,-593.2) -> (-221.9,-603.4)), so the two
  // draped surfaces meet on one clean line instead of overlapping
  { kind: 'plaza', id: SRC + '/mackey-sw-corner', poly: [...CORNER, [-219.72, -600.3], [-218.14, -594.0]] },
];

// yellow-painted curb: north up the sidewalk's east edge, round the corner, west along the service road's south edge
const CURBS = [
  { color: 0xc9a227, pts: [[-214.75, -595.9], ...CORNER.slice(1), [-219.72, -600.3]] },
];

function arcLine(head, c, r, a0, a1, n) {
  const out = head.slice();
  for (let i = 1; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; out.push([c[0] + r * Math.cos(a), c[1] - r * Math.sin(a)]); }
  return out;
}

export function areaFixes(zone) {
  if (!Array.isArray(zone.areas) || zone.areas.some((a) => a && a.src === SRC)) return;
  for (const a of AREAS) zone.areas.push({ ...a, src: SRC });
}

// 15 cm wide, 15 cm tall curb strip: road-side face + top, draped on the terrain per vertex
export function fixProps(terrain) {
  const hy = (x, z) => (terrain && !terrain.flat ? terrain.heightAt(x, z) : 0);
  const P = [], C = [];
  for (const k of CURBS) {
    const r = ((k.color >> 16) & 255) / 255, g = ((k.color >> 8) & 255) / 255, b = (k.color & 255) / 255;
    for (let i = 0; i + 1 < k.pts.length; i++) {
      const [x0, z0] = k.pts[i], [x1, z1] = k.pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0) || 1;
      const nx = (z1 - z0) / L, nz = -(x1 - x0) / L, w = 0.15, h = 0.15; // left of the walk direction = back of the curb; the face looks at the road
      const q = (x, z, o, up) => [x + nx * o, hy(x, z) + up, z + nz * o];
      const quad = (a, b2, c, d) => { P.push(...a, ...b2, ...c, ...a, ...c, ...d); for (let j = 0; j < 6; j++) C.push(r, g, b); };
      quad(q(x0, z0, 0, -0.05), q(x1, z1, 0, -0.05), q(x1, z1, 0, h), q(x0, z0, 0, h)); // face
      quad(q(x0, z0, 0, h), q(x1, z1, 0, h), q(x1, z1, w, h), q(x0, z0, w, h)); // top, back toward the walk
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(P, 3));
  geo.setAttribute('color', new Float32BufferAttribute(C, 3));
  geo.computeVertexNormals();
  const m = new Mesh(geo, new MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: 2 }));
  m.name = 'world_fix_curbs';
  m.receiveShadow = true;
  return m;
}
