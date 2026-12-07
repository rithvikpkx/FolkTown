/**
 * Runtime health for `/metrics` and the metrics log: event-loop delay (`monitorEventLoopDelay`),
 * event-loop utilisation, garbage-collection pauses (a `PerformanceObserver` on 'gc'), and, where
 * Linux shows them, three views of waiting for a CPU:
 * - the main thread's own wait (`/proc/thread-self/schedstat`);
 * - the CPU quota of the process's cgroup (`cpu.stat`: periods that ran out of quota, and for how
 *   long the cgroup was paused);
 * - CPU pressure (PSI) for that cgroup and for the whole machine.
 * Together with the per-tick CPU time (`processCpu`, which metrics.ts records for each tick) they
 * tell slow ticks caused by our own work apart from quota throttling and from other programs on
 * the machine. Each of the three is null where it can't be read (macOS, an old kernel, PSI off).
 * Where the whole machine's CPU time went (`/proc/stat`) adds the time a hypervisor took away
 * (steal), which schedstat and PSI don't report as such, and interrupt time; null where
 * unreadable too. `hostInfo` names the machine (CPU, kernel, Node) for the startup log and
 * `/metrics`, so figures from different hosts can be compared.
 *
 * The cgroup is the process's own (`/proc/self/cgroup`), looked up below the cgroup mount: under
 * systemd the service's, and in a container (Docker, Pterodactyl) the container's, which with its
 * own cgroup namespace is the mount's root. Where the mount doesn't show it (cgroup v1 in Docker,
 * which mounts the container's own cgroup at the root), the mount's root is read; for a process in
 * the root cgroup that counts the whole machine. A quota set on a parent cgroup isn't seen.
 *
 * Figures are kept per window. `rotate` closes the current window, and `stats` reports the closed
 * window until the next `rotate`; the metrics log rotates once a minute, so the log and `/metrics`
 * both show the last whole minute. Before the first `rotate` (or with the log off) `stats` reports
 * everything since the sampler started.
 */
import { existsSync, readFileSync } from 'node:fs';
import * as os from 'node:os';
import {
  type EventLoopUtilization,
  monitorEventLoopDelay,
  PerformanceObserver,
  performance,
} from 'node:perf_hooks';

/**
 * `monitorEventLoopDelay`'s sampling interval. Each sample is the time between two of its timer
 * callbacks, so it includes this interval, which `stats` takes off.
 */
export const LOOP_RESOLUTION_MS = 10;

/**
 * The process's CPU time so far (every thread) in milliseconds, from one `process.cpuUsage()`:
 * `userMs` running its own code (JavaScript, V8's compiler and GC, Node and OpenSSL, so TLS
 * encryption too), `systemMs` in the kernel on its behalf (system calls such as socket writes,
 * page faults). The ticker reads it around each tick.
 *
 * Process CPU rather than the main thread's: on Linux the thread clock (`process.threadCpuUsage`,
 * RUSAGE_THREAD) only moves on at scheduler events, so a short tick would read too little CPU,
 * while RUSAGE_SELF brings the calling thread up to date. It also counts GC and other helper
 * threads that ran during the tick, so the tick's wall time minus this (metrics.ts's off-CPU
 * time) is a lower bound on its time off a CPU. On a VM whose kernel doesn't take steal out of
 * task time, time stolen while the process ran counts here too (see `HostCpu.steal`).
 *
 * Linux keeps the sum exact but divides it between user and system by sampling which of the two
 * was running at each scheduler tick (every 1 to 10 ms), so one game tick's split is lumpy; the
 * split averaged over many ticks is sound.
 */
export function processCpu(): { userMs: number; systemMs: number } {
  const { user, system } = process.cpuUsage();
  return { userMs: user / 1000, systemMs: system / 1000 };
}

/** The main thread's time on and waiting for a CPU over the window (Linux schedstat). */
export interface SchedStats {
  /** Time it ran on a CPU. */
  runMs: number;
  /** Time it was ready to run but waited for a CPU: other programs, or the quota running out. */
  waitMs: number;
  /** Times it was given a CPU. */
  slices: number;
}

/**
 * The CPU accounting of the process's cgroup over the window (`cpu.stat`); in a container, the
 * container's. Every process in the cgroup counts, not only this one.
 */
export interface CgroupCpu {
  /** cgroup v2, or v1's `cpu,cpuacct` controllers. */
  version: 1 | 2;
  /** CPU time the cgroup used, all threads. Each field is null if the kernel doesn't show it. */
  usageMs: number | null;
  /** Quota periods (usually 100 ms each). */
  periods: number | null;
  /** Periods that ran out of quota, so the cgroup was paused until the next period began. */
  throttled: number | null;
  /** Time the cgroup spent paused for quota. */
  throttledMs: number | null;
  /**
   * The cgroup's own quota in CPUs (quota ÷ period) at the end of the window; null without one.
   * A parent cgroup's quota isn't seen.
   */
  limitCpus: number | null;
}

/** CPU pressure (Linux PSI): how much of the time tasks were ready to run but had no CPU. */
export interface CpuPressure {
  /** Percent of the time at least one task waited, averaged over 10 s and 60 s (as read last). */
  someAvg10: number;
  someAvg60: number;
  /** Time at least one task waited, over the window. */
  someMs: number;
  /** The same for every task waiting at once; null where the kernel doesn't report it. */
  fullAvg10: number | null;
  fullMs: number | null;
}

/**
 * Where the whole machine's CPU time went over the window, as shares (0 to 1) of the time of every
 * CPU, from the first line of `/proc/stat`. It isn't per container: on a VM it is the whole VM.
 */
export interface HostCpu {
  /**
   * Taken by the hypervisor for other guests. Unless the kernel subtracts steal from task time
   * (paravirtual steal accounting, which `no-steal-acc` turns off: `HostInfo.noStealAcc`), the
   * task that was running is billed for it, so it shows inside a tick's CPU time (on-CPU) and
   * the main thread's schedstat run time. Steal while a CPU is halted shows as a late timer or
   * as run-queue wait instead.
   */
  steal: number;
  /** Serving hardware interrupts. */
  irq: number;
  /** Serving software interrupts (network, timers). */
  softirq: number;
  /** Idle, not counting I/O wait. */
  idle: number;
}

export interface RuntimeStats {
  /** Seconds the figures cover. */
  windowS: number;
  /** How late the event loop ran its timers, beyond the sampling interval. */
  eventLoop: { meanMs: number; p50Ms: number; p99Ms: number; maxMs: number };
  /** The share of the window the event loop was busy (ticks, messages, timers), 0 to 1. */
  elu: number;
  /** GC pauses in the window. */
  gc: { count: number; totalMs: number; maxMs: number };
  /** GC pauses since the sampler started. */
  gcSinceStart: { count: number; totalMs: number };
  /** The main thread's scheduler figures; null where unreadable. */
  sched: SchedStats | null;
  /**
   * CPU use and quota throttling of the process's cgroup (in a container, the container's); null
   * where unreadable.
   */
  cgroup: CgroupCpu | null;
  /** CPU pressure inside that cgroup; null where unreadable. */
  pressure: CpuPressure | null;
  /** CPU pressure on the whole machine (`/proc/pressure/cpu`); null where unreadable. */
  hostPressure: CpuPressure | null;
  /** Where the whole machine's CPU time went; null where unreadable or no clock tick passed. */
  hostCpu: HostCpu | null;
}

export interface RuntimeSource {
  /** Closes the current window: `stats` reports it until the next `rotate`. */
  rotate(): void;
  stats(): RuntimeStats;
  /** Stops sampling. `stats` keeps answering with the figures it has. */
  stop(): void;
}

export interface RuntimeSamplerOptions {
  /** `now` in milliseconds; it only measures the window length. Default `performance.now`. */
  now?: () => number;
  /**
   * Where the cgroup filesystem is mounted. Default '/sys/fs/cgroup'. The process's own cgroup
   * (`<procDir>/self/cgroup`) is looked for below it.
   */
  cgroupDir?: string;
  /** Where procfs is mounted. Default '/proc'. */
  procDir?: string;
}

/** Cumulative counters as read from the kernel, which a window reports the change of. */
interface SchedReading {
  runNs: number;
  waitNs: number;
  slices: number;
}

interface CgroupReading {
  version: 1 | 2;
  usageUs: number | null;
  periods: number | null;
  throttled: number | null;
  throttledUs: number | null;
  limitCpus: number | null;
}

interface PressureReading {
  someAvg10: number;
  someAvg60: number;
  someTotalUs: number;
  fullAvg10: number | null;
  fullTotalUs: number | null;
}

interface Readings {
  elu: EventLoopUtilization;
  sched: SchedReading | null;
  cgroup: CgroupReading | null;
  pressure: PressureReading | null;
  hostPressure: PressureReading | null;
  hostCpu: HostCpuReading | null;
}

/**
 * `/proc/stat`'s first line, in clock ticks summed over every CPU: user, nice, system, idle,
 * iowait, irq, softirq and steal, in that order.
 */
type HostCpuReading = readonly number[];

/** Where idle, irq, softirq and steal are in a `HostCpuReading`. */
const HOST_IDLE = 3;
const HOST_IRQ = 5;
const HOST_SOFTIRQ = 6;
const HOST_STEAL = 7;

function round(n: number, places = 3): number {
  const f = 10 ** places;
  return Math.round(n * f) / f;
}

function readText(path: string): string | null {
  try {
    return readFileSync(path, 'utf8');
  } catch {
    return null;
  }
}

/** `key value` lines (cgroup `cpu.stat`), keeping the numeric values. */
function keyValues(text: string): Map<string, number> {
  const out = new Map<string, number>();
  for (const line of text.split('\n')) {
    const [key, value] = line.trim().split(/\s+/);
    const n = Number(value);
    if (key && value !== undefined && Number.isFinite(n)) out.set(key, n);
  }
  return out;
}

/** The first number in `text` (a one-value file such as `cpuacct.usage`), or null. */
function firstNumber(text: string | null): number | null {
  if (text === null) return null;
  const n = Number(text.trim().split(/\s+/)[0]);
  return Number.isFinite(n) ? n : null;
}

/** Quota ÷ period, or null when there is no quota (v2 `max`, v1 -1) or it can't be read. */
function quotaCpus(quota: number | null, period: number | null): number | null {
  if (quota === null || period === null || quota <= 0 || period <= 0) return null;
  return round(quota / period, 2);
}

/** cgroup v2's `cpu.max` ('max 100000' or '150000 100000'). */
function cpuMax(text: string | null): number | null {
  if (text === null) return null;
  const [quota, period] = text.trim().split(/\s+/);
  if (quota === 'max') return null;
  return quotaCpus(Number(quota), Number(period));
}

/**
 * The process's own cgroups, from `/proc/self/cgroup`: each v1 controller, and '' for the v2
 * hierarchy, to its path from the cgroup namespace's root. Empty where the file can't be read.
 */
function ownCgroups(procDir: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const line of (readText(`${procDir}/self/cgroup`) ?? '').split('\n')) {
    // 'id:controllers:path', and the path may hold ':' itself.
    const first = line.indexOf(':');
    const second = line.indexOf(':', first + 1);
    if (first < 0 || second < 0) continue;
    const path = line.slice(second + 1);
    for (const controller of line.slice(first + 1, second).split(',')) out.set(controller, path);
  }
  return out;
}

/**
 * The folder of the cgroup at `path` (from `/proc/self/cgroup`) below `mount`, if it has `file`;
 * else `mount` itself. That covers '/', a path outside the namespace ('/../…'), and a cgroup the
 * mount doesn't show (cgroup v1 in Docker, which mounts the container's own cgroup at the root).
 */
function cgroupFolder(mount: string, path: string | undefined, file: string): string {
  if (path === undefined || !path.startsWith('/') || path === '/') return mount;
  if (path.split('/').includes('..')) return mount;
  const folder = `${mount}${path}`;
  return existsSync(`${folder}/${file}`) ? folder : mount;
}

/**
 * cgroup v2 in `v2` (the process's cgroup folder), else v1's `cpu,cpuacct` (or separate `cpu` and
 * `cpuacct`) controllers under `dir`, each in the process's own cgroup where the mount shows it.
 */
function readCgroup(dir: string, v2: string, own: Map<string, string>): CgroupReading | null {
  const stat = readText(`${v2}/cpu.stat`);
  if (stat !== null) {
    const kv = keyValues(stat);
    if (kv.has('usage_usec')) {
      return {
        version: 2,
        usageUs: kv.get('usage_usec') ?? null,
        periods: kv.get('nr_periods') ?? null,
        throttled: kv.get('nr_throttled') ?? null,
        throttledUs: kv.get('throttled_usec') ?? null,
        limitCpus: cpuMax(readText(`${v2}/cpu.max`)),
      };
    }
  }
  for (const mount of ['cpu,cpuacct', 'cpu']) {
    const base = cgroupFolder(`${dir}/${mount}`, own.get('cpu'), 'cpu.stat');
    const text = readText(`${base}/cpu.stat`);
    if (text === null) continue;
    const kv = keyValues(text);
    const throttledNs = kv.get('throttled_time');
    const acct = cgroupFolder(`${dir}/cpuacct`, own.get('cpuacct'), 'cpuacct.usage');
    const usageNs = firstNumber(
      readText(`${base}/cpuacct.usage`) ?? readText(`${acct}/cpuacct.usage`),
    );
    return {
      version: 1,
      usageUs: usageNs === null ? null : usageNs / 1000,
      periods: kv.get('nr_periods') ?? null,
      throttled: kv.get('nr_throttled') ?? null,
      throttledUs: throttledNs === undefined ? null : throttledNs / 1000,
      limitCpus: quotaCpus(
        firstNumber(readText(`${base}/cpu.cfs_quota_us`)),
        firstNumber(readText(`${base}/cpu.cfs_period_us`)),
      ),
    };
  }
  return null;
}

/** A PSI file: 'some avg10=1.00 avg60=0.50 avg300=0.10 total=12345' and maybe a 'full' line. */
function readPressure(path: string): PressureReading | null {
  const text = readText(path);
  if (text === null) return null;
  const lines = new Map<string, Map<string, number>>();
  for (const line of text.split('\n')) {
    const [kind, ...fields] = line.trim().split(/\s+/);
    if (kind !== 'some' && kind !== 'full') continue;
    const values = new Map<string, number>();
    for (const field of fields) {
      const eq = field.indexOf('=');
      const n = Number(field.slice(eq + 1));
      if (eq > 0 && Number.isFinite(n)) values.set(field.slice(0, eq), n);
    }
    lines.set(kind, values);
  }
  const some = lines.get('some');
  const someAvg10 = some?.get('avg10');
  const someAvg60 = some?.get('avg60');
  const someTotalUs = some?.get('total');
  if (someAvg10 === undefined || someAvg60 === undefined || someTotalUs === undefined) return null;
  const full = lines.get('full');
  return {
    someAvg10,
    someAvg60,
    someTotalUs,
    fullAvg10: full?.get('avg10') ?? null,
    fullTotalUs: full?.get('total') ?? null,
  };
}

/** The calling thread's schedstat: nanoseconds on a CPU, nanoseconds waiting, slices. */
function readSched(procDir: string): SchedReading | null {
  const text =
    readText(`${procDir}/thread-self/schedstat`) ?? readText(`${procDir}/self/schedstat`);
  if (text === null) return null;
  const [runNs, waitNs, slices] = text.trim().split(/\s+/).map(Number);
  if (![runNs, waitNs, slices].every((n) => Number.isFinite(n))) return null;
  return { runNs: runNs as number, waitNs: waitNs as number, slices: slices as number };
}

/**
 * The first line of `/proc/stat`: 'cpu  user nice system idle iowait irq softirq steal guest
 * guest_nice'. It keeps the first eight: user and nice already include guest and guest_nice.
 * Null without the steal column (Linux before 2.6.11).
 */
function readHostCpu(procDir: string): HostCpuReading | null {
  const text = readText(`${procDir}/stat`);
  if (text === null) return null;
  const [label, ...fields] = (text.split('\n')[0] ?? '').trim().split(/\s+/);
  const ticks = fields.slice(0, 8).map(Number);
  if (label !== 'cpu' || ticks.length < 8 || !ticks.every((v) => Number.isFinite(v))) return null;
  return ticks;
}

/** The change in a counter over the window: null if either end is missing, never negative. */
function change(from: number | null, to: number | null, scale = 1): number | null {
  if (from === null || to === null) return null;
  return round(Math.max(0, to - from) * scale);
}

function schedChange(from: SchedReading | null, to: SchedReading | null): SchedStats | null {
  if (from === null || to === null) return null;
  return {
    runMs: change(from.runNs, to.runNs, 1e-6) as number,
    waitMs: change(from.waitNs, to.waitNs, 1e-6) as number,
    slices: change(from.slices, to.slices) as number,
  };
}

function cgroupChange(from: CgroupReading | null, to: CgroupReading | null): CgroupCpu | null {
  if (from === null || to === null || from.version !== to.version) return null;
  return {
    version: to.version,
    usageMs: change(from.usageUs, to.usageUs, 1e-3),
    periods: change(from.periods, to.periods),
    throttled: change(from.throttled, to.throttled),
    throttledMs: change(from.throttledUs, to.throttledUs, 1e-3),
    limitCpus: to.limitCpus,
  };
}

function pressureChange(
  from: PressureReading | null,
  to: PressureReading | null,
): CpuPressure | null {
  if (from === null || to === null) return null;
  return {
    someAvg10: to.someAvg10,
    someAvg60: to.someAvg60,
    someMs: change(from.someTotalUs, to.someTotalUs, 1e-3) as number,
    fullAvg10: to.fullAvg10,
    fullMs: change(from.fullTotalUs, to.fullTotalUs, 1e-3),
  };
}

/**
 * Each share is its counter's change over the sum of every counter's change. A counter that went
 * down counts as 0 (the kernel lets iowait go down), in the sum too, so no share passes 1.
 */
function hostCpuChange(from: HostCpuReading | null, to: HostCpuReading | null): HostCpu | null {
  if (from === null || to === null) return null;
  const moved = to.map((v, i) => Math.max(0, v - (from[i] ?? v)));
  const total = moved.reduce((sum, v) => sum + v, 0);
  if (!(total > 0)) return null;
  const share = (i: number) => round((moved[i] ?? 0) / total);
  return {
    steal: share(HOST_STEAL),
    irq: share(HOST_IRQ),
    softirq: share(HOST_SOFTIRQ),
    idle: share(HOST_IDLE),
  };
}

/** Starts sampling now. */
export function startRuntimeSampler(options: RuntimeSamplerOptions = {}): RuntimeSource {
  const now = options.now ?? (() => performance.now());
  const cgroupDir = options.cgroupDir ?? '/sys/fs/cgroup';
  const procDir = options.procDir ?? '/proc';
  const own = ownCgroups(procDir);
  const read = (): Readings => {
    const v2 = cgroupFolder(cgroupDir, own.get(''), 'cpu.stat');
    return {
      elu: performance.eventLoopUtilization(),
      sched: readSched(procDir),
      cgroup: readCgroup(cgroupDir, v2, own),
      pressure: readPressure(`${v2}/cpu.pressure`),
      hostPressure: readPressure(`${procDir}/pressure/cpu`),
      hostCpu: readHostCpu(procDir),
    };
  };

  const loop = monitorEventLoopDelay({ resolution: LOOP_RESOLUTION_MS });
  loop.enable();
  let windowStart = now();
  let start = read();
  let gcCount = 0;
  let gcTotal = 0;
  let gcMax = 0;
  let allCount = 0;
  let allTotal = 0;
  let closed: RuntimeStats | null = null;
  let stopped = false;

  const observer = new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      gcCount++;
      gcTotal += entry.duration;
      if (entry.duration > gcMax) gcMax = entry.duration;
      allCount++;
      allTotal += entry.duration;
    }
  });
  observer.observe({ entryTypes: ['gc'] });

  /** Histogram nanoseconds to milliseconds of delay beyond the sampling interval. */
  const delay = (ns: number) => round(Math.max(0, ns / 1e6 - LOOP_RESOLUTION_MS));

  /** The window from `start` to `end`. */
  function measure(end: Readings): RuntimeStats {
    const sampled = loop.count > 0;
    const elu = performance.eventLoopUtilization(end.elu, start.elu).utilization;
    return {
      windowS: round(Math.max(0, now() - windowStart) / 1000, 1),
      eventLoop: {
        meanMs: sampled ? delay(loop.mean) : 0,
        p50Ms: sampled ? delay(loop.percentile(50)) : 0,
        p99Ms: sampled ? delay(loop.percentile(99)) : 0,
        maxMs: sampled ? delay(loop.max) : 0,
      },
      elu: Number.isFinite(elu) ? round(elu) : 0,
      gc: { count: gcCount, totalMs: round(gcTotal), maxMs: round(gcMax) },
      gcSinceStart: { count: allCount, totalMs: round(allTotal) },
      sched: schedChange(start.sched, end.sched),
      cgroup: cgroupChange(start.cgroup, end.cgroup),
      pressure: pressureChange(start.pressure, end.pressure),
      hostPressure: pressureChange(start.hostPressure, end.hostPressure),
      hostCpu: hostCpuChange(start.hostCpu, end.hostCpu),
    };
  }

  return {
    rotate() {
      if (stopped) return;
      const end = read();
      closed = measure(end);
      start = end;
      loop.reset();
      gcCount = 0;
      gcTotal = 0;
      gcMax = 0;
      windowStart = now();
    },
    stats() {
      return closed ?? measure(read());
    },
    stop() {
      if (stopped) return;
      closed ??= measure(read());
      stopped = true;
      loop.disable();
      observer.disconnect();
    },
  };
}

/** The machine the server runs on: the startup log and `/metrics` show it to compare hosts by. */
export interface HostInfo {
  /** The first CPU's model and clock speed in MHz as the OS reports them; null where it doesn't. */
  cpuModel: string | null;
  cpuMHz: number | null;
  /** CPUs the OS shows (`os.cpus()`), and how many Node reckons the process may use. */
  cpus: number;
  usableCpus: number;
  /** `os.type()`, `os.release()` (on Linux the kernel's version) and `process.arch`. */
  os: string;
  release: string;
  arch: string;
  /** `process.version`. */
  node: string;
  /** Linux's clock source, such as `tsc` or `kvm-clock`; null where unreadable (macOS). */
  clocksource: string | null;
  /**
   * Whether the kernel's command line has `no-steal-acc`, which keeps steal in the running task's
   * CPU time (see `HostCpu.steal`); null where unreadable.
   */
  noStealAcc: boolean | null;
}

export interface HostInfoOptions {
  /** Where procfs and sysfs are mounted. Default '/proc' and '/sys'. */
  procDir?: string;
  sysDir?: string;
  /** Optional CPU reader for deterministic tests on dynamic-frequency hosts. Default `os.cpus`. */
  cpus?: () => os.CpuInfo[];
}

/** Reads `HostInfo` (a few small files; once, at startup). */
export function hostInfo(options: HostInfoOptions = {}): HostInfo {
  const procDir = options.procDir ?? '/proc';
  const sysDir = options.sysDir ?? '/sys';
  const cpus = (options.cpus ?? os.cpus)();
  const first = cpus[0];
  const model = first?.model.trim() ?? '';
  const clocksource = readText(
    `${sysDir}/devices/system/clocksource/clocksource0/current_clocksource`,
  )?.trim();
  const cmdline = readText(`${procDir}/cmdline`);
  return {
    cpuModel: model === '' ? null : model,
    cpuMHz: first !== undefined && first.speed > 0 ? first.speed : null,
    cpus: cpus.length,
    usableCpus: os.availableParallelism(),
    os: os.type(),
    release: os.release(),
    arch: process.arch,
    node: process.version,
    clocksource: clocksource === undefined || clocksource === '' ? null : clocksource,
    noStealAcc: cmdline === null ? null : cmdline.trim().split(/\s+/).includes('no-steal-acc'),
  };
}

/**
 * `info` as one log line: 'host: <CPU model> at 2450 MHz, 2 CPUs (2 usable), Linux 5.15.0-91
 * x64, Node v24.11.0, clocksource kvm-clock, no-steal-acc no'. The last two only where readable.
 */
export function hostInfoText(info: HostInfo): string {
  const speed = info.cpuMHz === null ? '' : ` at ${info.cpuMHz} MHz`;
  const cpus = `${info.cpus} ${info.cpus === 1 ? 'CPU' : 'CPUs'} (${info.usableCpus} usable)`;
  return (
    `host: ${info.cpuModel ?? 'unknown CPU'}${speed}, ${cpus}, ` +
    `${info.os} ${info.release} ${info.arch}, Node ${info.node}` +
    (info.clocksource === null ? '' : `, clocksource ${info.clocksource}`) +
    (info.noStealAcc === null ? '' : `, no-steal-acc ${info.noStealAcc ? 'yes' : 'no'}`)
  );
}
