/**
 * Build version, embedded by `build.mjs` through esbuild's `define`. Unbundled dev runs report
 * `dev`.
 */
declare const __FT_VERSION__: string | undefined;

export const VERSION: string = typeof __FT_VERSION__ === 'string' ? __FT_VERSION__ : 'dev';
