/**
 * Online play: the entry point the lobby calls (`startOnline`), and the session that runs a match
 * against the game server inside the single-player game.
 *
 * Loaded with a dynamic `import()` by the lobby, so it has no import-time side effects and the
 * single-player game never evaluates the netcode.
 */

/**
 * @typedef {{ kind: 'quick' } | { kind: 'room', code: string } | { kind: 'create', private: boolean }} JoinRequest
 * @typedef {{ code: number, message: string }} JoinError
 */

/**
 * Joins a room. Call it from a click handler: it takes pointer lock and resumes audio while the
 * gesture is still valid.
 *
 * @param {{ name: string, join: JoinRequest }} options
 * @returns {Promise<{ room: string, private: boolean }>} resolves on the first `welcome`; rejects
 *   with a `JoinError` (a close code and its message) if the socket closes before one.
 */
export async function startOnline(options) {
  void options;
  throw { code: 4000, message: 'Online play is not available yet' };
}

/** Leaves the room (sends `leave`, closes the socket) and drops the session. Safe to call twice. */
export function stopOnline() {}

/** The running session, or null. For netdebug and test tools. */
export function onlineSession() {
  return null;
}
