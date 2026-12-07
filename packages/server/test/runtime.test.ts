import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import * as os from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  type HostInfo,
  hostInfo,
  hostInfoText,
  processCpu,
  type RuntimeSource,
  startRuntimeSampler,
} from '../src/runtime.ts';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Holds the event loop for `ms`. */
function block(ms: number): void {
  const until = performance.now() + ms;
  while (performance.now() < until) {
    // Busy.
  }
}

/** Makes plenty of short-lived garbage, enough for several young-generation collections. */
function churn(): number {
  let kept = 0;
  for (let i = 0; i < 40; i++) {
    const junk: { i: number; s: string }[] = [];
    for (let j = 0; j < 20_000; j++) junk.push({ i: j, s: `item ${j}` });
    kept += junk.length;
  }
  return kept;
}

let sampler: RuntimeSource | null = null;
const dirs: string[] = [];

afterEach(() => {
  sampler?.stop();
  sampler = null;
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/** A stand-in for /sys/fs/cgroup and /proc in a temp dir, with a writer for its files. */
function fakeLinux() {
  const root = mkdtempSync(join(os.tmpdir(), 'folktown-runtime-'));
  dirs.push(root);
  return {
    cgroupDir: join(root, 'cgroup'),
    procDir: join(root, 'proc'),
    write(path: string, text: string) {
      const file = join(root, path);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, text);
    },
  };
}

/** A cgroup v2 cpu.stat. */
function cpuStat(usageUs: number, periods: number, throttled: number, throttledUs: number): string {
  return (
    `usage_usec ${usageUs}\nuser_usec 1\nsystem_usec 2\nnr_periods ${periods}\n` +
    `nr_throttled ${throttled}\nthrottled_usec ${throttledUs}\nnr_bursts 0\nburst_usec 0\n`
  );
}

/** A PSI file with both lines. */
function psi(someAvg10: number, someTotalUs: number, fullTotalUs: number): string {
  return (
    `some avg10=${someAvg10.toFixed(2)} avg60=1.00 avg300=0.50 total=${someTotalUs}\n` +
    `full avg10=0.00 avg60=0.00 avg300=0.00 total=${fullTotalUs}\n`
  );
}

describe('startRuntimeSampler', () => {
  it('measures event-loop delay, utilisation and GC pauses, per window', async () => {
    let t = 0;
    sampler = startRuntimeSampler({ now: () => t });
    const empty = sampler.stats();
    expect(empty.eventLoop).toEqual({ meanMs: 0, p50Ms: 0, p99Ms: 0, maxMs: 0 });
    await sleep(40);
    block(150);
    expect(churn()).toBeGreaterThan(0);
    await sleep(60);
    t = 30_000;
    sampler.rotate();
    const first = sampler.stats();
    expect(first.windowS).toBe(30);
    expect(first.eventLoop.maxMs).toBeGreaterThanOrEqual(100);
    expect(first.eventLoop.p99Ms).toBeGreaterThan(0);
    expect(first.eventLoop.p50Ms).toBeLessThanOrEqual(first.eventLoop.p99Ms);
    // Busy for at least 150 of about 250 ms.
    expect(first.elu).toBeGreaterThan(0.3);
    expect(first.elu).toBeLessThanOrEqual(1);
    expect(first.gc.count).toBeGreaterThan(0);
    expect(first.gc.totalMs).toBeGreaterThan(0);
    expect(first.gc.maxMs).toBeLessThanOrEqual(first.gc.totalMs);
    expect(first.gcSinceStart).toEqual({ count: first.gc.count, totalMs: first.gc.totalMs });

    // The closed window stays put while the next one fills.
    await sleep(60);
    expect(sampler.stats()).toEqual(first);
    t = 90_000;
    sampler.rotate();
    const second = sampler.stats();
    expect(second.windowS).toBe(60);
    // The 150 ms block was in the first window only.
    expect(second.eventLoop.maxMs).toBeLessThan(first.eventLoop.maxMs);
    expect(second.elu).toBeLessThan(first.elu);
    expect(second.gcSinceStart.count).toBe(first.gc.count + second.gc.count);
  });

  it('keeps its figures after stop, and stops once', async () => {
    sampler = startRuntimeSampler();
    await sleep(30);
    sampler.stop();
    const frozen = sampler.stats();
    block(30);
    await sleep(30);
    sampler.rotate();
    sampler.stop();
    expect(sampler.stats()).toEqual(frozen);
  });

  it("reads cgroup v2 CPU use, quota throttling and pressure, and the main thread's wait", () => {
    const fs = fakeLinux();
    fs.write('cgroup/cpu.stat', cpuStat(1_000_000, 100, 2, 5000));
    fs.write('cgroup/cpu.max', '200000 100000\n');
    fs.write('cgroup/cpu.pressure', psi(0.5, 10_000, 0));
    // Kernels before 5.13 have no 'full' line for the whole machine's CPU.
    fs.write('proc/pressure/cpu', 'some avg10=2.50 avg60=1.25 avg300=0.10 total=1000000\n');
    fs.write('proc/thread-self/schedstat', '1000000000 2000000 50\n');
    fs.write('proc/stat', 'cpu  1000 5 500 8000 100 10 40 50 7 0\ncpu0 1 2 3 4 5 6 7 8 9 0\n');
    let t = 0;
    sampler = startRuntimeSampler({ now: () => t, cgroupDir: fs.cgroupDir, procDir: fs.procDir });

    fs.write('cgroup/cpu.stat', cpuStat(4_000_000, 700, 5, 17_500));
    fs.write('cgroup/cpu.pressure', psi(4.1, 2_410_000, 1000));
    fs.write('proc/pressure/cpu', 'some avg10=3.00 avg60=1.50 avg300=0.20 total=1800000\n');
    fs.write('proc/thread-self/schedstat', '8500000000 252000000 9050\n');
    fs.write('proc/stat', 'cpu  1600 5 700 9000 150 20 80 150 37 0\ncpu0 1 2 3 4 5 6 7 8 9 0\n');
    t = 60_000;
    sampler.rotate();
    const s = sampler.stats();
    expect(s.cgroup).toEqual({
      version: 2,
      usageMs: 3000,
      periods: 600,
      throttled: 3,
      throttledMs: 12.5,
      limitCpus: 2,
    });
    expect(s.pressure).toEqual({
      someAvg10: 4.1,
      someAvg60: 1,
      someMs: 2400,
      fullAvg10: 0,
      fullMs: 1,
    });
    expect(s.hostPressure).toEqual({
      someAvg10: 3,
      someAvg60: 1.5,
      someMs: 800,
      fullAvg10: null,
      fullMs: null,
    });
    expect(s.sched).toEqual({ runMs: 7500, waitMs: 250, slices: 9000 });
    // 2000 clock ticks in the window (the guest column's 30 are inside user's 600).
    expect(s.hostCpu).toEqual({ steal: 0.05, irq: 0.005, softirq: 0.02, idle: 0.5 });

    // The closed window stays exactly as it was (soak counts each minute once by comparing them),
    fs.write('cgroup/cpu.stat', cpuStat(5_000_000, 800, 5, 17_500));
    fs.write('cgroup/cpu.max', 'max 100000\n');
    expect(sampler.stats()).toEqual(s);
    // and the next window starts where it ended, now without a quota.
    t = 120_000;
    sampler.rotate();
    expect(sampler.stats().cgroup).toEqual({
      version: 2,
      usageMs: 1000,
      periods: 100,
      throttled: 0,
      throttledMs: 0,
      limitCpus: null,
    });
  });

  it('falls back to cgroup v1 and to /proc/self/schedstat', () => {
    const fs = fakeLinux();
    const v1 = 'cgroup/cpu,cpuacct';
    fs.write(`${v1}/cpu.stat`, 'nr_periods 10\nnr_throttled 1\nthrottled_time 3000000\n');
    fs.write(`${v1}/cpuacct.usage`, '5000000000\n');
    fs.write(`${v1}/cpu.cfs_quota_us`, '50000\n');
    fs.write(`${v1}/cpu.cfs_period_us`, '100000\n');
    fs.write('proc/self/schedstat', '100 200 3\n');
    sampler = startRuntimeSampler({ cgroupDir: fs.cgroupDir, procDir: fs.procDir });
    fs.write(`${v1}/cpu.stat`, 'nr_periods 70\nnr_throttled 4\nthrottled_time 9000000\n');
    fs.write(`${v1}/cpuacct.usage`, '8000000000\n');
    fs.write('proc/self/schedstat', '2000100 3000200 13\n');
    sampler.rotate();
    const s = sampler.stats();
    expect(s.cgroup).toEqual({
      version: 1,
      usageMs: 3000,
      periods: 60,
      throttled: 3,
      throttledMs: 6,
      limitCpus: 0.5,
    });
    expect(s.sched).toEqual({ runMs: 2, waitMs: 3, slices: 10 });
    expect(s.pressure).toBeNull();
    expect(s.hostPressure).toBeNull();

    // Separate cpu and cpuacct hierarchies, without a quota.
    sampler.stop();
    const split = fakeLinux();
    split.write('cgroup/cpu/cpu.stat', 'nr_periods 0\nnr_throttled 0\nthrottled_time 0\n');
    split.write('cgroup/cpu/cpu.cfs_quota_us', '-1\n');
    split.write('cgroup/cpu/cpu.cfs_period_us', '100000\n');
    split.write('cgroup/cpuacct/cpuacct.usage', '1000000\n');
    sampler = startRuntimeSampler({ cgroupDir: split.cgroupDir, procDir: split.procDir });
    split.write('cgroup/cpuacct/cpuacct.usage', '4000000\n');
    sampler.rotate();
    expect(sampler.stats().cgroup).toEqual({
      version: 1,
      usageMs: 3,
      periods: 0,
      throttled: 0,
      throttledMs: 0,
      limitCpus: null,
    });
  });

  it("reads the process's own cgroup where the mount shows it, not the mount's root", () => {
    const fs = fakeLinux();
    const svc = 'cgroup/system.slice/folktown.service';
    fs.write('proc/self/cgroup', '0::/system.slice/folktown.service\n');
    // The root's files count the whole machine, without a quota.
    fs.write('cgroup/cpu.stat', cpuStat(50_000_000, 0, 0, 0));
    fs.write('cgroup/cpu.pressure', psi(9, 0, 0));
    fs.write(`${svc}/cpu.stat`, cpuStat(1_000_000, 100, 2, 5000));
    fs.write(`${svc}/cpu.max`, '150000 100000\n');
    fs.write(`${svc}/cpu.pressure`, psi(0.5, 10_000, 0));
    sampler = startRuntimeSampler({ cgroupDir: fs.cgroupDir, procDir: fs.procDir });
    fs.write('cgroup/cpu.stat', cpuStat(90_000_000, 0, 0, 0));
    fs.write('cgroup/cpu.pressure', psi(9, 9_000_000, 0));
    fs.write(`${svc}/cpu.stat`, cpuStat(3_000_000, 700, 5, 17_500));
    fs.write(`${svc}/cpu.pressure`, psi(1.5, 30_000, 0));
    sampler.rotate();
    const s = sampler.stats();
    expect(s.cgroup).toEqual({
      version: 2,
      usageMs: 2000,
      periods: 600,
      throttled: 3,
      throttledMs: 12.5,
      limitCpus: 1.5,
    });
    expect(s.pressure).toMatchObject({ someAvg10: 1.5, someMs: 20 });
  });

  it("uses the mount's root for '/', a path outside the namespace, or one it doesn't show", () => {
    for (const own of ['/', '/../outside.scope', '/system.slice/gone.service']) {
      sampler?.stop();
      const fs = fakeLinux();
      fs.write('proc/self/cgroup', `0::${own}\n`);
      fs.write('cgroup/cpu.stat', cpuStat(1_000_000, 0, 0, 0));
      // What '/../outside.scope' would name, were it followed.
      fs.write('outside.scope/cpu.stat', cpuStat(0, 0, 0, 0));
      sampler = startRuntimeSampler({ cgroupDir: fs.cgroupDir, procDir: fs.procDir });
      fs.write('cgroup/cpu.stat', cpuStat(4_000_000, 0, 0, 0));
      fs.write('outside.scope/cpu.stat', cpuStat(99_000_000, 0, 0, 0));
      sampler.rotate();
      expect(sampler.stats().cgroup?.usageMs, own).toBe(3000);
    }
  });

  it('finds its own cgroup under cgroup v1 too, and reads the root where Docker mounts it', () => {
    const svc = '/system.slice/folktown.service';
    const v1 = 'cgroup/cpu,cpuacct';
    const fs = fakeLinux();
    // A hybrid host: v1 controllers, and the v2 hierarchy mounted elsewhere.
    fs.write('proc/self/cgroup', `4:cpu,cpuacct:${svc}\n1:name=systemd:${svc}\n0::${svc}\n`);
    fs.write(`${v1}/cpu.stat`, 'nr_periods 0\nnr_throttled 0\nthrottled_time 0\n');
    fs.write(`${v1}/cpuacct.usage`, '0\n');
    fs.write(`${v1}${svc}/cpu.stat`, 'nr_periods 10\nnr_throttled 1\nthrottled_time 3000000\n');
    fs.write(`${v1}${svc}/cpuacct.usage`, '5000000000\n');
    fs.write(`${v1}${svc}/cpu.cfs_quota_us`, '50000\n');
    fs.write(`${v1}${svc}/cpu.cfs_period_us`, '100000\n');
    sampler = startRuntimeSampler({ cgroupDir: fs.cgroupDir, procDir: fs.procDir });
    fs.write(`${v1}/cpuacct.usage`, '99000000000\n');
    fs.write(`${v1}${svc}/cpu.stat`, 'nr_periods 70\nnr_throttled 4\nthrottled_time 9000000\n');
    fs.write(`${v1}${svc}/cpuacct.usage`, '8000000000\n');
    sampler.rotate();
    expect(sampler.stats().cgroup).toEqual({
      version: 1,
      usageMs: 3000,
      periods: 60,
      throttled: 3,
      throttledMs: 6,
      limitCpus: 0.5,
    });
    sampler.stop();

    // Separate cpu and cpuacct hierarchies, each showing the service's own cgroup.
    const split = fakeLinux();
    split.write('proc/self/cgroup', `5:cpuacct:${svc}\n3:cpu:${svc}\n`);
    split.write(`cgroup/cpu${svc}/cpu.stat`, 'nr_periods 0\nnr_throttled 0\nthrottled_time 0\n');
    split.write('cgroup/cpuacct/cpuacct.usage', '0\n');
    split.write(`cgroup/cpuacct${svc}/cpuacct.usage`, '1000000\n');
    sampler = startRuntimeSampler({ cgroupDir: split.cgroupDir, procDir: split.procDir });
    split.write('cgroup/cpuacct/cpuacct.usage', '99000000\n');
    split.write(`cgroup/cpuacct${svc}/cpuacct.usage`, '4000000\n');
    sampler.rotate();
    expect(sampler.stats().cgroup).toMatchObject({ version: 1, usageMs: 3 });
    sampler.stop();

    // Docker on v1 mounts the container's own cgroup at each controller's root.
    const docker = fakeLinux();
    docker.write('proc/self/cgroup', '4:cpu,cpuacct:/docker/0123abcd\n');
    docker.write(`${v1}/cpu.stat`, 'nr_periods 0\nnr_throttled 0\nthrottled_time 0\n');
    docker.write(`${v1}/cpuacct.usage`, '1000000\n');
    sampler = startRuntimeSampler({ cgroupDir: docker.cgroupDir, procDir: docker.procDir });
    docker.write(`${v1}/cpuacct.usage`, '3000000\n');
    sampler.rotate();
    expect(sampler.stats().cgroup).toMatchObject({ version: 1, usageMs: 2 });
  });

  it('keeps each host CPU share within 100 % when iowait goes down', () => {
    const fs = fakeLinux();
    fs.write('proc/stat', 'cpu  1000 5 500 8000 100 10 40 50 7 0\n');
    sampler = startRuntimeSampler({ cgroupDir: fs.cgroupDir, procDir: fs.procDir });
    // A near-idle host: only idle moved, while the kernel took 40 ticks off iowait.
    fs.write('proc/stat', 'cpu  1000 5 500 9000 60 10 40 50 7 0\n');
    sampler.rotate();
    expect(sampler.stats().hostCpu).toEqual({ steal: 0, irq: 0, softirq: 0, idle: 1 });
  });

  it("reports null for what it can't read, down to single fields", () => {
    const none = fakeLinux();
    sampler = startRuntimeSampler({ cgroupDir: none.cgroupDir, procDir: none.procDir });
    sampler.rotate();
    expect(sampler.stats()).toMatchObject({
      sched: null,
      cgroup: null,
      pressure: null,
      hostPressure: null,
      hostCpu: null,
    });
    sampler.stop();

    // /proc/stat without the steal column (before Linux 2.6.11), and with no clock tick between.
    const old = fakeLinux();
    old.write('proc/stat', 'cpu  1 2 3 4 5 6 7\n');
    sampler = startRuntimeSampler({ cgroupDir: old.cgroupDir, procDir: old.procDir });
    sampler.rotate();
    expect(sampler.stats().hostCpu).toBeNull();
    sampler.stop();
    const still = fakeLinux();
    still.write('proc/stat', 'cpu  1 2 3 4 5 6 7 8 0 0\n');
    sampler = startRuntimeSampler({ cgroupDir: still.cgroupDir, procDir: still.procDir });
    sampler.rotate();
    expect(sampler.stats().hostCpu).toBeNull();
    sampler.stop();

    // A root cgroup counts usage but has no quota to throttle against.
    const root = fakeLinux();
    root.write('cgroup/cpu.stat', 'usage_usec 1000\nuser_usec 600\nsystem_usec 400\n');
    root.write('proc/thread-self/schedstat', 'garbage\n');
    sampler = startRuntimeSampler({ cgroupDir: root.cgroupDir, procDir: root.procDir });
    root.write('cgroup/cpu.stat', 'usage_usec 3000\nuser_usec 1800\nsystem_usec 1200\n');
    sampler.rotate();
    expect(sampler.stats()).toMatchObject({
      sched: null,
      cgroup: {
        version: 2,
        usageMs: 2,
        periods: null,
        throttled: null,
        throttledMs: null,
        limitCpus: null,
      },
    });
  });
});

describe('processCpu', () => {
  it("counts the process's CPU time in milliseconds, as user and system time", () => {
    const before = processCpu();
    block(30);
    const after = processCpu();
    const user = after.userMs - before.userMs;
    const system = after.systemMs - before.systemMs;
    // Busy for 30 ms of wall time: close to 30 ms of CPU unless the process was descheduled.
    // Helper threads (GC, the thread pool) may add a little. A busy loop is user time.
    expect(user + system).toBeGreaterThan(5);
    expect(user + system).toBeLessThan(200);
    expect(user).toBeGreaterThan(0);
    expect(system).toBeGreaterThanOrEqual(0);
  });
});

describe('hostInfo', () => {
  it('names the CPU, the OS and Node, and reads the clock source and no-steal-acc', () => {
    const linux = fakeLinux();
    const fakeCpus: os.CpuInfo[] = [
      {
        model: '  Intel(R) Xeon(R) Platinum 8164 CPU @ 2.00GHz  ',
        speed: 2000,
        times: { user: 1, nice: 0, sys: 1, idle: 10, irq: 0 },
      },
      {
        model: 'Intel(R) Xeon(R) Platinum 8164 CPU @ 2.00GHz',
        speed: 1800,
        times: { user: 1, nice: 0, sys: 1, idle: 10, irq: 0 },
      },
    ];
    const paths = {
      procDir: linux.procDir,
      sysDir: join(dirname(linux.procDir), 'sys'),
      cpus: () => fakeCpus,
    };
    linux.write('proc/cmdline', 'BOOT_IMAGE=/vmlinuz root=/dev/vda1 ro no-steal-acc quiet\n');
    linux.write('sys/devices/system/clocksource/clocksource0/current_clocksource', 'kvm-clock\n');
    expect(hostInfo(paths)).toEqual({
      cpuModel: 'Intel(R) Xeon(R) Platinum 8164 CPU @ 2.00GHz',
      cpuMHz: 2000,
      cpus: 2,
      usableCpus: os.availableParallelism(),
      os: os.type(),
      release: os.release(),
      arch: process.arch,
      node: process.version,
      clocksource: 'kvm-clock',
      noStealAcc: true,
    });
    linux.write('proc/cmdline', 'BOOT_IMAGE=/vmlinuz root=/dev/vda1 ro quiet\n');
    expect(hostInfo(paths).noStealAcc).toBe(false);

    // Live os.cpus() read (without racing dynamic cpufreq MHz shifts between two syscalls)
    const live = hostInfo({
      procDir: linux.procDir,
      sysDir: join(dirname(linux.procDir), 'sys'),
    });
    expect(live.cpus).toBe(os.cpus().length);
    expect(live.cpuMHz === null || (Number.isFinite(live.cpuMHz) && live.cpuMHz > 0)).toBe(true);
  });

  it("gives null for the files it can't read, as on macOS", () => {
    const linux = fakeLinux();
    const info = hostInfo({
      procDir: linux.procDir,
      sysDir: join(dirname(linux.procDir), 'sys'),
    });
    expect(info).toMatchObject({ clocksource: null, noStealAcc: null, node: process.version });
    expect(info.cpus).toBeGreaterThan(0);
  });

  it('puts it on one line, leaving out what is unknown', () => {
    const info: HostInfo = {
      cpuModel: 'AMD EPYC 7B13',
      cpuMHz: 2450,
      cpus: 2,
      usableCpus: 2,
      os: 'Linux',
      release: '5.15.0-91-generic',
      arch: 'x64',
      node: 'v24.11.0',
      clocksource: 'kvm-clock',
      noStealAcc: false,
    };
    expect(hostInfoText(info)).toBe(
      'host: AMD EPYC 7B13 at 2450 MHz, 2 CPUs (2 usable), Linux 5.15.0-91-generic x64, ' +
        'Node v24.11.0, clocksource kvm-clock, no-steal-acc no',
    );
    const bare = { ...info, cpuModel: null, cpuMHz: null, cpus: 1, usableCpus: 1 };
    expect(hostInfoText({ ...bare, clocksource: null, noStealAcc: null })).toBe(
      'host: unknown CPU, 1 CPU (1 usable), Linux 5.15.0-91-generic x64, Node v24.11.0',
    );
    expect(hostInfoText({ ...bare, noStealAcc: true })).toContain(', no-steal-acc yes');
  });
});
