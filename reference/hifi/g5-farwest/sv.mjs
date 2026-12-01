// usage: node sv.mjs name x z heading [pitch] [fov]   (local campus metres) -> sv/<name>.jpg ; logs metadata to sv/log.json
import fs from 'fs';
const env = fs.readFileSync('/Users/rithvikpraveenkumar/Codebox/Repos/FolkTown/.env.local', 'utf8');
const KEY = (env.match(/GOOGLE_MAPS_API_KEY\s*=\s*"?([^"\n]+)/) || [])[1];
const [name, x, z, h, p = '5', fov = '90'] = process.argv.slice(2);
const lon = -86.91406754 + +x / 84740.07, lat = 40.42728706 - +z / 110574;
const dir = new URL('./sv/', import.meta.url).pathname; fs.mkdirSync(dir, { recursive: true });
const meta = await (await fetch(`https://maps.googleapis.com/maps/api/streetview/metadata?location=${lat},${lon}&radius=40&source=outdoor&key=${KEY}`)).json();
const log = fs.existsSync(dir + 'log.json') ? JSON.parse(fs.readFileSync(dir + 'log.json')) : {};
if (meta.status !== 'OK') { console.log(name, meta.status); process.exit(0); }
const { lat: la, lng: lo } = meta.location; const px = (lo + 86.91406754) * 84740.07, pz = -(la - 40.42728706) * 110574;
const r = await fetch(`https://maps.googleapis.com/maps/api/streetview?size=640x640&pano=${meta.pano_id}&heading=${h}&pitch=${p}&fov=${fov}&key=${KEY}`);
fs.writeFileSync(dir + name + '.jpg', Buffer.from(await r.arrayBuffer()));
log[name] = { pano: meta.pano_id, date: meta.date, copyright: meta.copyright, x: +px.toFixed(1), z: +pz.toFixed(1), heading: +h, pitch: +p, fov: +fov };
fs.writeFileSync(dir + 'log.json', JSON.stringify(log, null, 1));
console.log(name, meta.date, px.toFixed(1), pz.toFixed(1));
