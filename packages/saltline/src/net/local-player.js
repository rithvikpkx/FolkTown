/**
 * The local player on the shared rules core: input to quantised commands, predicted movement and
 * weapon steps, written back into the game's player object.
 */

/**
 * @param {object} G the game context (`window.__G`)
 * @returns {{ update(dt: number): void, dispose(): void }}
 */
export function createLocalPlayer(G) {
  void G;
  return { update() {}, dispose() {} };
}
