// node tools/alt-dorms-sw/set-poses.mjs '{"id":{...pose}}' [--del id1,id2]  — merge poses into world-poses.json
import fs from 'node:fs';
const f = new URL('./world-poses.json', import.meta.url);
const W = JSON.parse(fs.readFileSync(f));
const args = process.argv.slice(2);
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--del') { for (const k of args[++i].split(',')) delete W[k]; continue; }
  Object.assign(W, JSON.parse(args[i]));
}
fs.writeFileSync(f, JSON.stringify(W, null, 1) + '\n');
