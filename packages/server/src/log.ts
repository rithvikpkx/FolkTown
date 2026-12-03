/** Timestamped console logging. The DBH panel console shows stdout and stderr as they are. */
export interface Logger {
  info(msg: string): void;
  warn(msg: string): void;
  error(msg: string): void;
}

function stamp(): string {
  return new Date().toISOString();
}

export function createLogger(): Logger {
  return {
    info: (msg) => console.log(`${stamp()} ${msg}`),
    warn: (msg) => console.warn(`${stamp()} WARN ${msg}`),
    error: (msg) => console.error(`${stamp()} ERROR ${msg}`),
  };
}

/** A logger that drops everything, for tests. */
export const silentLogger: Logger = { info() {}, warn() {}, error() {} };

/** `1 bot`, `2 bots`: a count and its noun, for log lines. */
export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}
