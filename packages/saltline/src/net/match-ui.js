/**
 * Online combat screens (G2): deploy, warm-up, respawn timer, spawn protection, scoreboards,
 * match clock and score-to-win, arena-edge warning and the match-end board.
 *
 * Stub: the G.netMatch contract only, so online.js can import and wire it. The screens follow.
 *
 *   G.netMatch = createMatchUi(G, onlineSession());
 *
 * The returned object is the `G.netMatch` loop.js talks to online: `menu(name)`, `dead()`,
 * `objective()`, `update(dt)` and `dispose()`. It reads the server's match state from
 * `G.events` (`net:welcome`, `net:match`, `net:roster`, `net:event`, `net:hit`, `net:damage`,
 * `net:elimination`, `net:close`) and from `session.client` (`id`, `match`, `roster`,
 * `stats.serverTick`). Single-player never creates it.
 *
 * @param {any} G the game object (`window.__G`)
 * @param {any} [session] `onlineSession()`: `{ client, remote, link, lp, room }`
 * @returns {{
 *   menu(name: string): void,
 *   dead(): void,
 *   objective(): string,
 *   update(dt: number): void,
 *   dispose(): void,
 * }}
 */
export function createMatchUi(G, session) {
  const room = () => session?.room || '';
  return {
    menu() {
      if (G.game && G.game.state === 'paused') G.game.resume();
    },
    dead() {
      if (G.hud) G.hud.message('Eliminated', 2.5);
    },
    objective() {
      return room() ? `Online · ${room()}` : 'Online';
    },
    update() {},
    dispose() {},
  };
}
