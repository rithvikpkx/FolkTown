/**
 * Saltline's rules core, shared by the online client, the game server and headless bot clients.
 *
 * Rules for everything under this folder:
 * - no browser, three.js, Node or clock APIs (`Math.random`, `Date.now`, `performance.now`);
 * - no allocation in the per-tick hot path;
 * - erasable TypeScript only, so Node can run it without a build step.
 */

/** Simulation and command rate. */
export const TICK_RATE = 60;
/** Seconds per tick. */
export const TICK_DT = 1 / TICK_RATE;
