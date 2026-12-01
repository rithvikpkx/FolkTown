// Mapillary search for the G4 west area. Usage: node mly.mjs list | node mly.mjs get <id> <out.jpg>
import fs from 'node:fs';
const env = Object.fromEntries(fs.readFileSync('/Users/rithvikpraveenkumar/Codebox/Repos/FolkTown/.env.local', 'utf8').split('\n').filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.split('=')[0].trim(), l.slice(l.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '')]));
const T = env.MAPILLARY_TOKEN;
const LAT0 = 40.42728706, LON0 = -86.91406754, K = 111320 * Math.cos((LAT0 * Math.PI) / 180);
const xz = (lon, lat) => [(lon - LON0) * K, -(lat - LAT0) * 110574];
const ll = (x, z) => [LON0 + x / K, LAT0 - z / 110574];
const cmd = process.argv[2];
if (cmd === 'list') {
  const [x0, z0, x1, z1] = (process.argv[3] || '-540,-70,-360,240').split(',').map(Number);
  const out = [];
  // tile the bbox into 60 m cells (API limits bbox size / result count)
  for (let x = x0; x < x1; x += 60) for (let z = z0; z < z1; z += 60) {
    const [a, b] = ll(x, z + 60), [c, d] = ll(Math.min(x + 60, x1), z);
    const u = `https://graph.mapillary.com/images?access_token=${T}&fields=id,captured_at,computed_compass_angle,compass_angle,computed_geometry,geometry,is_pano,camera_type,creator&bbox=${a},${b},${c},${d}&limit=500`;
    const r = await fetch(u); const j = await r.json();
    if (!j.data) { console.error('err', JSON.stringify(j).slice(0, 200)); continue; }
    for (const im of j.data) { const g = (im.computed_geometry || im.geometry).coordinates, [px, pz] = xz(g[0], g[1]); out.push({ id: im.id, x: +px.toFixed(1), z: +pz.toFixed(1), h: Math.round(im.computed_compass_angle ?? im.compass_angle), pano: im.is_pano, t: new Date(im.captured_at).toISOString().slice(0, 10), by: im.creator?.username }); }
  }
  fs.writeFileSync(new URL('./mly-list.json', import.meta.url), JSON.stringify(out));
  console.log(out.length);
} else if (cmd === 'get') {
  for (let i = 3; i + 1 < process.argv.length; i += 2) {
    const id = process.argv[i], outp = process.argv[i + 1];
    const j = await (await fetch(`https://graph.mapillary.com/${id}?access_token=${T}&fields=thumb_2048_url,creator,captured_at`)).json();
    const b = Buffer.from(await (await fetch(j.thumb_2048_url)).arrayBuffer()); fs.writeFileSync(outp, b);
    console.log(id, outp, j.creator?.username, j.captured_at && new Date(j.captured_at).toISOString().slice(0, 10), b.length);
  }
}
