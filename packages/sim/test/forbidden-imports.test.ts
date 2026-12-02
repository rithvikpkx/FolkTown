import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const PACKAGES = join(import.meta.dirname, '..', '..');
const SIM = join(PACKAGES, 'sim', 'src');
/** Code that must run unchanged in the browser, in Node and in headless bot clients. */
const PORTABLE = [SIM, join(PACKAGES, 'netcode', 'src'), join(PACKAGES, 'shared', 'src', 'net')];
/** The rules core: also no clocks or ambient randomness, so prediction replays exactly. */
const CORE = join(SIM, 'saltline');

const SPECIFIER = /(?:from\s+|import\s*\(\s*|require\s*\(\s*)['"]([^'"]+)['"]/g;
const FORBIDDEN_SPECIFIER =
  /^(?:@folktown\/(?:client|saltline|server)(?:\/.*)?|three(?:\/.*)?|ws(?:\/.*)?|node:.*|(?:\.{1,2}\/)+(?:.*\/)?client(?:\/.*)?)$/;
const GLOBALS = /\b(?:window|document)\./;
const NONDETERMINISM = /\b(?:Math\.random|Date\.now|performance\.now)\b/;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : p.endsWith('.ts') ? [p] : [];
  });
}

/** Source with comments removed, so documentation may name what the code must not use. */
function code(file: string): string {
  return readFileSync(file, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

function badImports(src: string): string[] {
  return [...src.matchAll(SPECIFIER)]
    .map((m) => m[1] as string)
    .filter((s) => FORBIDDEN_SPECIFIER.test(s));
}

describe('sim isolation', () => {
  it('imports nothing from client, three, ws or node, and touches no window/document', () => {
    const bad: string[] = [];
    for (const dir of PORTABLE) {
      for (const f of files(dir)) {
        if (f.endsWith('.test.ts')) continue;
        const src = code(f);
        const imports = badImports(src);
        if (imports.length > 0) bad.push(`${relative(PACKAGES, f)}: ${imports.join(', ')}`);
        if (GLOBALS.test(src)) bad.push(`${relative(PACKAGES, f)}: window/document`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('keeps clocks and Math.random out of the rules core', () => {
    const bad = files(CORE)
      .filter((f) => !f.endsWith('.test.ts') && NONDETERMINISM.test(code(f)))
      .map((f) => relative(PACKAGES, f));
    expect(bad).toEqual([]);
  });

  it('recognises the imports it forbids', () => {
    const forbidden = [
      "import * as THREE from 'three';",
      "import { WebSocket } from 'ws';",
      "import { readFileSync } from 'node:fs';",
      "import { x } from '@folktown/saltline/src/net/online.js';",
      "import { y } from '../../client/src/main.ts';",
      "const z = await import('@folktown/server');",
    ];
    for (const line of forbidden) expect(badImports(line), line).toHaveLength(1);
    const allowed = [
      "import { Rng } from './rng.ts';",
      "import { PROTOCOL_VERSION } from '@folktown/shared/net';",
      "import { wsHelper } from './wsHelper.ts';",
    ];
    for (const line of allowed) expect(badImports(line), line).toHaveLength(0);
  });
});
