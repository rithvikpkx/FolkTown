/**
 * Network statistics for the debug overlay and the M3 gate. `NetStats` is one object, updated in
 * place by NetClient (read it as often as you like; values change at most once per update). NaN
 * means not known yet.
 */

export interface NetStats {
  /** Round-trip time from pings, ms, smoothed. */
  rttMs: number;
  /** Snapshot arrival jitter (RFC 3550 interarrival jitter), ms. */
  jitterMs: number;
  /** How far behind the newest snapshot other players are drawn, ms. */
  interpDelayMs: number;
  /** Snapshots received per second. */
  snapshotRate: number;
  /** Own-position prediction error at the last snapshot, m (0 when the server agreed). */
  predictionErrorM: number;
  /** 99th percentile of the prediction errors since the last reset, m. */
  predictionErrorP99M: number;
  /** The server tick estimated now, fractional. */
  serverTick: number;
  /** This client's commands queued on the server, from the last snapshot. */
  inputQueueDepth: number;
  /** The queue depth time dilation steers toward. */
  queueTarget: number;
  /** Simulation speed factor, 0.97..1.03; below 1 when the server queue is too deep. */
  dilation: number;
  bytesInPerSec: number;
  bytesOutPerSec: number;
  /** Time spent in netcode per frame (update and frame handling), ms, smoothed. */
  netcodeMsPerFrame: number;
  /** How far the server rewound other players for this client's last attack, ms (estimated). */
  lastRewindMs: number;
  /** Snapshots whose own state differed from the prediction. */
  corrections: number;
  /** Corrections that snapped (teleport, or over the snap distance) instead of blending. */
  snaps: number;
  /** Times the interpolation ran out of snapshots and extrapolated. */
  underruns: number;
  /** Ticks skipped to drain a backlog in the server queue. */
  skippedTicks: number;
  /** Other players drawn this frame. */
  remotePlayers: number;
  /** Time the host spends drawing other players per frame, ms. Set by the host; never written here. */
  remoteMsPerFrame: number;
}

export function createNetStats(): NetStats {
  return {
    rttMs: Number.NaN,
    jitterMs: Number.NaN,
    interpDelayMs: Number.NaN,
    snapshotRate: 0,
    predictionErrorM: Number.NaN,
    predictionErrorP99M: Number.NaN,
    serverTick: Number.NaN,
    inputQueueDepth: Number.NaN,
    queueTarget: Number.NaN,
    dilation: 1,
    bytesInPerSec: 0,
    bytesOutPerSec: 0,
    netcodeMsPerFrame: 0,
    lastRewindMs: Number.NaN,
    corrections: 0,
    snaps: 0,
    underruns: 0,
    skippedTicks: 0,
    remotePlayers: 0,
    remoteMsPerFrame: Number.NaN,
  };
}

/** Histogram bins: 1 mm wide up to this many millimetres; larger errors share one bin. */
const ERROR_BINS = 2500;

/**
 * A histogram of prediction errors in metres: exact zeros counted apart, then 1 mm bins up to
 * 2.5 m. Quantiles are reported as the upper edge of their bin (never above the maximum).
 */
export class ErrorStats {
  /** Errors recorded. */
  count = 0;
  /** Errors that were exactly zero: the server agreed bit for bit. */
  zeros = 0;
  /** Largest error recorded, m. */
  max = 0;
  /** Sum of the errors, m. */
  sum = 0;
  private readonly bins = new Uint32Array(ERROR_BINS + 1);

  add(errorM: number): void {
    if (!(errorM >= 0)) return;
    this.count++;
    this.sum += errorM;
    if (errorM > this.max) this.max = errorM;
    if (errorM === 0) {
      this.zeros++;
      return;
    }
    const bin = Math.min(ERROR_BINS, Math.floor(errorM * 1000));
    this.bins[bin] = (this.bins[bin] as number) + 1;
  }

  /** The `q` quantile (0..1) of the recorded errors, m; 0 when none are recorded. */
  quantile(q: number): number {
    if (this.count === 0) return 0;
    const rank = Math.max(1, Math.ceil(Math.min(1, Math.max(0, q)) * this.count));
    if (rank <= this.zeros) return 0;
    let seen = this.zeros;
    for (let i = 0; i <= ERROR_BINS; i++) {
      seen += this.bins[i] as number;
      if (seen >= rank) return i === ERROR_BINS ? this.max : Math.min(this.max, (i + 1) / 1000);
    }
    return this.max;
  }

  get p50(): number {
    return this.quantile(0.5);
  }

  get p99(): number {
    return this.quantile(0.99);
  }

  get mean(): number {
    return this.count === 0 ? 0 : this.sum / this.count;
  }

  reset(): void {
    this.count = 0;
    this.zeros = 0;
    this.max = 0;
    this.sum = 0;
    this.bins.fill(0);
  }
}
