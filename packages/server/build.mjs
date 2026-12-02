// Bundles the game server into one file for DanBot: dist/server.mjs, for Node 20.12 or later,
// plus dist/build.json ({ version, minNode }) for the deploy script.
//
// The Node version check sits in the banner and must run before anything else. ES modules link
// every static import before running any code, and an import that an older Node lacks (such as
// `parseEnv` from node:util, new in 20.12) would fail at link time with an unclear error. So the
// bundle keeps one static import, node:module's createRequire, and the builtinsViaRequire plugin
// turns every import of a Node built-in into a require() call that runs after the check.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { isBuiltin } from 'node:module';
import { dirname, join } from 'node:path';
import { build } from 'esbuild';

const MIN_NODE = '20.12.0';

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

/**
 * `import … from 'node:fs'` becomes `require('node:fs')`, which runs in order, after the banner.
 */
const builtinsViaRequire = {
  name: 'builtins-via-require',
  setup(b) {
    b.onResolve({ filter: /^[a-z]/ }, (args) => {
      const imported = args.kind === 'import-statement' || args.kind === 'dynamic-import';
      return imported && isBuiltin(args.path)
        ? { path: args.path, namespace: 'ft-builtin' }
        : undefined;
    });
    b.onLoad({ filter: /.*/, namespace: 'ft-builtin' }, (args) => ({
      contents: `module.exports = require(${JSON.stringify(args.path)});`,
      loader: 'js',
    }));
  },
};

const [minMajor, minMinor] = MIN_NODE.split('.').map(Number);
const banner = [
  "import { createRequire as __ftCreateRequire } from 'node:module';",
  '{',
  "  const [major, minor] = process.versions.node.split('.').map(Number);",
  `  if (major < ${minMajor} || (major === ${minMajor} && minor < ${minMinor})) {`,
  `    console.error('The FolkTown game server needs Node ${MIN_NODE} or later; ' +`,
  "      'this is Node ' + process.version + '.');",
  '    process.exit(1);',
  '  }',
  '}',
  // ws is CommonJS and calls require() for Node built-ins, which an ES module doesn't have.
  'const require = __ftCreateRequire(import.meta.url);',
].join('\n');

const version = process.env.FT_VERSION || gitVersion();
const outfile = process.env.FT_OUTFILE || 'dist/server.mjs';

const result = await build({
  entryPoints: ['src/main.ts'],
  outfile,
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node20',
  // ws loads these native add-ons only if they're installed; it works without them.
  external: ['bufferutil', 'utf-8-validate'],
  define: { __FT_VERSION__: JSON.stringify(version) },
  plugins: [builtinsViaRequire],
  banner: { js: banner },
  metafile: true,
  legalComments: 'none',
  logLevel: 'warning',
});

// Any static import left in the bundle would link before the version check runs.
const statics = Object.values(result.metafile.outputs)
  .flatMap((output) => output.imports)
  .filter((imported) => imported.external && imported.kind === 'import-statement')
  .map((imported) => imported.path);
if (statics.length > 0) {
  console.error(`the bundle has static imports the version check can't precede: ${statics}`);
  process.exit(1);
}

mkdirSync(dirname(outfile), { recursive: true });
writeFileSync(
  join(dirname(outfile), 'build.json'),
  `${JSON.stringify({ version, minNode: MIN_NODE }, null, 2)}\n`,
);

console.log(`built ${outfile} (${version}, Node ${MIN_NODE} or later)`);
