/**
 * Other players: puppets posed from interpolated snapshots, with team tints and nameplates.
 */

/**
 * @param {object} G the game context (`window.__G`)
 * @returns {{ update(dt: number, states: ArrayLike<object>, count: number): void, dispose(): void }}
 */
export function createRemotePlayers(G) {
  void G;
  return { update() {}, dispose() {} };
}
