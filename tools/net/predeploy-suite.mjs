#!/usr/bin/env node
/**
 * Single-command 7-step automated network pre-deploy gate (`V-NET-066`).
 *
 * Runs in strict order:
 * 1. `pnpm net:bench`
 * 2. `pnpm net:abuse`
 * 3. `pnpm net:checks` (lag, drop, takeover, names)
 * 4. `pnpm net:restart`
 * 5. `pnpm net:tabs 16`
 * 6. `pnpm net:soak -- --minutes 10` (10-minute soak)
 * 7. `node tools/net/golden-traces.mjs campus --check`
 */

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(HERE, '../..');

export function buildPredeploySteps({ soakMinutes = 10 } = {}) {
  const minutesStr = String(soakMinutes);
  return [
    Object.freeze({
      id: 'bench',
      label: 'pnpm net:bench',
      cmd: 'pnpm',
      args: Object.freeze(['net:bench']),
    }),
    Object.freeze({
      id: 'abuse',
      label: 'pnpm net:abuse',
      cmd: 'pnpm',
      args: Object.freeze(['net:abuse']),
    }),
    Object.freeze({
      id: 'checks',
      label: 'pnpm net:checks',
      cmd: 'pnpm',
      args: Object.freeze(['net:checks']),
      subchecks: Object.freeze(['lag', 'drop', 'takeover', 'names']),
    }),
    Object.freeze({
      id: 'restart',
      label: 'pnpm net:restart',
      cmd: 'pnpm',
      args: Object.freeze(['net:restart']),
    }),
    Object.freeze({
      id: 'tabs',
      label: 'pnpm net:tabs 16',
      cmd: 'pnpm',
      args: Object.freeze(['net:tabs', '16']),
    }),
    Object.freeze({
      id: 'soak',
      label: `pnpm net:soak -- --minutes ${minutesStr}`,
      cmd: 'pnpm',
      args: Object.freeze(['net:soak', '--', '--minutes', minutesStr]),
    }),
    Object.freeze({
      id: 'golden_traces',
      label: 'node tools/net/golden-traces.mjs campus --check',
      cmd: 'node',
      args: Object.freeze(['tools/net/golden-traces.mjs', 'campus', '--check']),
    }),
  ];
}

export const PREDEPLOY_STEPS = Object.freeze(buildPredeploySteps({ soakMinutes: 10 }));

function defaultSpawnStepRunner(step, { cwd = REPO_ROOT, env = process.env } = {}) {
  return new Promise((resolve) => {
    const startMs = performance.now();
    const child = spawn(step.cmd, [...step.args], {
      cwd,
      env,
      stdio: 'inherit',
    });
    child.on('error', (err) => {
      resolve({
        exitCode: 1,
        durationMs: Math.round(performance.now() - startMs),
        error: err.message,
      });
    });
    child.on('close', (code) => {
      resolve({
        exitCode: code ?? 1,
        durationMs: Math.round(performance.now() - startMs),
      });
    });
  });
}

/**
 * Executes all 7 `V-NET-066` network verification steps sequentially, failing as soon as any
 * listed sub-check exits non-zero.
 */
export async function runPredeploySuite({
  runner = defaultSpawnStepRunner,
  soakMinutes = 10,
  stopOnFailure = true,
} = {}) {
  const steps = buildPredeploySteps({ soakMinutes });
  const results = [];
  let failedStep = null;

  for (const step of steps) {
    let outcome;
    try {
      const raw = await runner(step);
      const exitCode =
        typeof raw === 'number'
          ? raw
          : typeof raw?.exitCode === 'number'
            ? raw.exitCode
            : raw?.ok === false
              ? 1
              : 0;
      outcome = {
        id: step.id,
        label: step.label,
        cmd: step.cmd,
        args: [...step.args],
        exitCode,
        ok: exitCode === 0,
        durationMs: raw?.durationMs ?? 0,
      };
    } catch (err) {
      outcome = {
        id: step.id,
        label: step.label,
        cmd: step.cmd,
        args: [...step.args],
        exitCode: 1,
        ok: false,
        error: err instanceof Error ? err.message : String(err),
        durationMs: 0,
      };
    }

    results.push(outcome);
    if (!outcome.ok && failedStep === null) {
      failedStep = step.id;
      if (stopOnFailure) break;
    }
  }

  return {
    ok: failedStep === null && results.length === steps.length,
    failedStep,
    results,
  };
}

async function main() {
  const args = process.argv.slice(2);
  const minIdx = args.indexOf('--soak-minutes');
  const soakMinutes = minIdx >= 0 ? Number(args[minIdx + 1]) : 10;

  const summary = await runPredeploySuite({ soakMinutes });
  if (!summary.ok) {
    console.error(`[predeploy-suite] FAILED at step "${summary.failedStep}"`);
    process.exitCode = 1;
    return;
  }
  console.log(`[predeploy-suite] All ${summary.results.length}/7 V-NET-066 gates passed.`);
}

function isExecutedDirectly() {
  try {
    return (
      Boolean(process.argv[1]) &&
      fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))
    );
  } catch {
    return false;
  }
}

if (isExecutedDirectly()) {
  main();
}
