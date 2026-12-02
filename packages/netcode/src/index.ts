/**
 * Client netcode: transport interface, server clock, prediction, interpolation and NetClient.
 *
 * Plain TypeScript with no DOM or Node APIs, so headless bot clients in tests run exactly the
 * game's code. Time and timers are injected by the host.
 */
export * from './client.ts';
export * from './clock.ts';
export * from './interpolation.ts';
export * from './lagsim.ts';
export * from './prediction.ts';
export * from './scheduler.ts';
export * from './stats.ts';
export {
  type CloseHandler,
  copyBytes,
  createTransportPair,
  frameBytes,
  type MessageHandler,
  type SocketLike,
  sanitizeCloseCode,
  socketTransport,
  type Transport,
  type TransportData,
} from './transport.ts';
