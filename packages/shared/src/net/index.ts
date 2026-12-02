/**
 * The multiplayer wire contract: protocol constants, the binary codec and name rules.
 * Shared by the Saltline client, the netcode package and the game server.
 */

/** Bumped whenever the wire format changes; a mismatch closes the socket with 4002. */
export const PROTOCOL_VERSION = 1;
