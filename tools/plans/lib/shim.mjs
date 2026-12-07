// tools/cpu-check.mjs's shared setup (import hooks, DOM shim, terrain), up to its first section, loaded as a module of our
// own so tools/plans scripts can build hotspot modules in plain Node. Returns { THREE, freshTerrain, SRC, noop }.
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export async function loadShim(ROOT) {
  const cpu = readFileSync(path.join(ROOT, 'tools/cpu-check.mjs'), 'utf8');
  const cut = cpu.indexOf(
    '// ================================================================ 1. terrain',
  );
  if (cut < 0) throw new Error('tools/cpu-check.mjs: section marker not found');
  // beside cpu-check (its ROOT is one level up); unique per process so parallel runs don't collide
  const shimFile = path.join(ROOT, 'tools', `.roomkit-shim-${process.pid}.mjs`);
  writeFileSync(
    shimFile,
    `${cpu.slice(0, cut).replace(/process\.argv\.slice\(2\)/, '[]')}\nexport const CTX = { THREE, freshTerrain, SRC, noop };\n`,
  );
  try {
    return (await import(pathToFileURL(shimFile).href)).CTX;
  } finally {
    rmSync(shimFile, { force: true });
  }
}
