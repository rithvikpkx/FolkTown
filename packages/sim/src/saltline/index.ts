/**
 * Saltline's rules core, shared by the online client, the game server and headless bot clients.
 *
 * Rules for everything under this folder:
 * - no browser, three.js, Node or clock APIs (`Math.random`, `Date.now`, `performance.now`);
 * - no allocation in the per-tick hot path;
 * - erasable TypeScript only, so Node can run it without a build step.
 *
 * Coordinator-owned barrel: modules are re-exported here as they land.
 */

export * from './bake.ts';
export * from './bots.ts';
export * from './hitbox.ts';
export * from './hitscan.ts';
export * from './match.ts';
export * from './nav.ts';
export * from './player.ts';
export * from './rng.ts';
export * from './state.ts';
export * from './tuning.ts';
export * from './types.ts';
export * from './vec.ts';
export * from './weapons.ts';
export * from './world.ts';
