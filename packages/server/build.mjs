// Bundles the game server into one file for DanBot: dist/server.mjs (Node 22 or later).
import { execFileSync } from 'node:child_process';
import { build } from 'esbuild';

function gitVersion() {
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
  try {
    const sha = git('rev-parse', '--short', 'HEAD');
    const dirty = git('status', '--porcelain', '--untracked-files=no') !== '';
    return dirty ? `${sha}-dirty` : sha;
  } catch {
    return 'unknown';
  }
}

const version = process.env.FT_VERSION || gitVersion();
const outfile = process.env.FT_OUTFILE || 'dist/server.mjs';

await build({
  entryPoints: ['src/main.ts'],
  outfile,
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  // ws loads these native add-ons only if they're installed; it works without them.
  external: ['bufferutil', 'utf-8-validate'],
  define: { __FT_VERSION__: JSON.stringify(version) },
  // ws is CommonJS and calls require() for Node built-ins, which an ESM bundle doesn't have.
  banner: {
    js: "import { createRequire as __ftCreateRequire } from 'node:module';\nconst require = __ftCreateRequire(import.meta.url);",
  },
  legalComments: 'none',
  logLevel: 'warning',
});

console.log(`built ${outfile} (${version})`);
