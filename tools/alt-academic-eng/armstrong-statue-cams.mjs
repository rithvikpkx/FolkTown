// Scratch: camera strings for the Armstrong statue render checks (statue frame -> world). Not a game file.
// usage: node tools/alt-academic-eng/armstrong-statue-cams.mjs  -> prints  name:{json pose}  args for saltline-hotspot-shots.mjs
const S = { x: -150.1, z: -429.4, yaw: -1.92, y: Number(process.env.BASEY || 0) };
const c = Math.cos(S.yaw), s = Math.sin(S.yaw);
const W = (u, h, v) => [S.x + u * c + v * s, S.y + h, S.z - u * s + v * c];
const V = {   // [eye local], [target local], fov
  'arms-statue-ref1': [[-1.9, 1.45, 3.6], [0.25, 1.15, 0.2], 50],   // Flickr 13188964845 (front, from his right)
  'arms-statue-ref2': [[-2.3, 1.2, 3.0], [0.15, 1.2, 0.2], 50],     // Flickr 13188976695 (lower, more from his right)
  'arms-statue-left': [[4.2, 1.6, 1.4], [0.3, 1.2, 0.0], 45],
  'arms-statue-back': [[-0.8, 1.9, -4.2], [0.3, 1.3, 0.0], 45],
  'arms-statue-face': [[1.3, 1.95, 2.2], [0.3, 1.9, 0.05], 35],
  'arms-statue-30m': [[-8, 1.7, 29], [0.3, 1.3, 0.0], 30],
  'arms-statue-130m': [[-30, 1.7, 127], [0.3, 1.3, 0.0], 8],
};
const out = [];
for (const [k, [e, t, fov]] of Object.entries(V)) {
  const cam = [...W(...e), ...W(...t)].map((v) => v.toFixed(2)).join(',');
  out.push(`'${k}:${JSON.stringify({ h: process.env.H || 'arms', cam, fov, size: 720 })}'`);
}
console.log(out.join(' '));
