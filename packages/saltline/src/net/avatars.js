/**
 * Player avatars: GLB models that meet docs/avatar-contract.md, else the procedural rig.
 */

/**
 * @param {object} G the game context (`window.__G`)
 * @returns {{ create(opts?: { tint?: number | null, url?: string | null }): object, dispose(): void }}
 */
export function createAvatars(G) {
  void G;
  return {
    create() {
      throw new Error('avatars.js: not implemented yet');
    },
    dispose() {},
  };
}
