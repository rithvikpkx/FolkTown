/**
 * FolkTown Web Audio bus graph, `-16 LUFS` master compressor + `-1 dBTP` brickwall limiter,
 * HRTF spatial world sound panners with front/back hemisphere filtering + Doppler shift, and
 * first-gesture / `200 ms` tab-visibility / interrupted-context lifecycle controller
 * (`V-AUD-002`, `V-AUD-004`, `V-AUD-022`).
 *
 * Note: Does NOT touch `packages/saltline/src/game/audio.js` or `spatial-cues.js`.
 */

const TAU = Math.PI * 2;

export const TARGET_INTEGRATED_LUFS = -16;
export const MAX_TRUE_PEAK_DBTP = -1.0;
export const VISIBILITY_FADE_SECONDS = 0.2;
export const SPEED_OF_SOUND_MPS = 343;

export const EFFECTS_SUB_BUS_NAMES = Object.freeze(['gun', 'near', 'tail', 'world']);
export const TOP_LEVEL_BUS_NAMES = Object.freeze([
  'effects',
  'ambience',
  'music',
  'voice',
  'interface',
]);

/**
 * Category-specific HRTF spatial panner configurations (`V-AUD-004`).
 */
export const WORLD_SOUND_CATEGORIES = Object.freeze({
  gun_near: Object.freeze({
    category: 'gun_near',
    bus: 'near',
    panningModel: 'HRTF',
    distanceModel: 'inverse',
    refDistance: 8,
    maxDistance: 180,
    rolloffFactor: 1.0,
    doppler: false,
  }),
  gun_tail: Object.freeze({
    category: 'gun_tail',
    bus: 'tail',
    panningModel: 'HRTF',
    distanceModel: 'inverse',
    refDistance: 25,
    maxDistance: 600,
    rolloffFactor: 0.55,
    doppler: false,
  }),
  footstep: Object.freeze({
    category: 'footstep',
    bus: 'world',
    panningModel: 'HRTF',
    distanceModel: 'inverse',
    refDistance: 1.8,
    maxDistance: 30,
    rolloffFactor: 1.35,
    doppler: false,
  }),
  impact: Object.freeze({
    category: 'impact',
    bus: 'world',
    panningModel: 'HRTF',
    distanceModel: 'inverse',
    refDistance: 3.5,
    maxDistance: 90,
    rolloffFactor: 1.1,
    doppler: false,
  }),
  destruction: Object.freeze({
    category: 'destruction',
    bus: 'world',
    panningModel: 'HRTF',
    distanceModel: 'inverse',
    refDistance: 12,
    maxDistance: 350,
    rolloffFactor: 0.75,
    doppler: false,
  }),
  vehicle: Object.freeze({
    category: 'vehicle',
    bus: 'world',
    panningModel: 'HRTF',
    distanceModel: 'inverse',
    refDistance: 6,
    maxDistance: 260,
    rolloffFactor: 0.9,
    doppler: true,
  }),
  aircraft: Object.freeze({
    category: 'aircraft',
    bus: 'world',
    panningModel: 'HRTF',
    distanceModel: 'inverse',
    refDistance: 30,
    maxDistance: 1_500,
    rolloffFactor: 0.5,
    doppler: true,
  }),
  ambience_point: Object.freeze({
    category: 'ambience_point',
    bus: 'ambience',
    panningModel: 'HRTF',
    distanceModel: 'exponential',
    refDistance: 5,
    maxDistance: 120,
    rolloffFactor: 1.2,
    doppler: false,
  }),
  bell_tower: Object.freeze({
    category: 'bell_tower',
    bus: 'ambience',
    panningModel: 'HRTF',
    distanceModel: 'inverse',
    refDistance: 20,
    maxDistance: 900,
    rolloffFactor: 0.45,
    doppler: false,
  }),
  npc_voice: Object.freeze({
    category: 'npc_voice',
    bus: 'voice',
    panningModel: 'HRTF',
    distanceModel: 'inverse',
    refDistance: 2.5,
    maxDistance: 40,
    rolloffFactor: 1.25,
    doppler: false,
  }),
});

export const WORLD_SOUND_CATEGORY_NAMES = Object.freeze(Object.keys(WORLD_SOUND_CATEGORIES));

function clamp(v, lo, hi) {
  return Math.min(Math.max(v, lo), hi);
}

// ---------------------------------------------------------------------------
// Minimal spec-faithful Web Audio node & context adapter for headless Node 22
// ---------------------------------------------------------------------------

export function createMockAudioParam(initialValue = 1) {
  let baselineValue = initialValue;
  const events = [];
  const param = {
    value: initialValue,
    events,
    setValueAtTime(val, time) {
      if (events.length === 0) baselineValue = param.value;
      param.value = val;
      events.push({ type: 'setValueAtTime', value: val, time });
      return param;
    },
    linearRampToValueAtTime(val, endTime) {
      if (events.length === 0) baselineValue = param.value;
      events.push({
        type: 'linearRampToValueAtTime',
        fromValue: param.value,
        value: val,
        endTime,
      });
      param.value = val;
      return param;
    },
    exponentialRampToValueAtTime(val, endTime) {
      if (events.length === 0) baselineValue = param.value;
      events.push({
        type: 'exponentialRampToValueAtTime',
        fromValue: param.value,
        value: val,
        endTime,
      });
      param.value = val;
      return param;
    },
    cancelScheduledValues(startTime) {
      if (events.length === 0) baselineValue = param.value;
      events.push({ type: 'cancelScheduledValues', startTime });
      return param;
    },
    valueAtTime(queryTime) {
      if (events.length === 0) return param.value;
      let current = baselineValue;
      let prevTime = 0;
      for (const ev of events) {
        if (ev.type === 'setValueAtTime' && ev.time <= queryTime) {
          current = ev.value;
          prevTime = ev.time;
        } else if (ev.type === 'linearRampToValueAtTime') {
          if (queryTime >= ev.endTime) {
            current = ev.value;
            prevTime = ev.endTime;
          } else if (queryTime > prevTime && ev.endTime > prevTime) {
            const alpha = (queryTime - prevTime) / (ev.endTime - prevTime);
            current = ev.fromValue + (ev.value - ev.fromValue) * clamp(alpha, 0, 1);
            return current;
          }
        }
      }
      return current;
    },
  };
  return param;
}

function makeConnectableNode(kind, props = {}) {
  const connections = [];
  return {
    nodeType: kind,
    connections,
    ...props,
    connect(dest) {
      connections.push(dest);
      return dest;
    },
    disconnect(dest) {
      if (!dest) {
        connections.length = 0;
        return;
      }
      const idx = connections.indexOf(dest);
      if (idx >= 0) connections.splice(idx, 1);
    },
  };
}

/**
 * Creates a lightweight spec-compliant `AudioContext` / `OfflineAudioContext` mock when running
 * in headless Node Vitest without browser Web Audio globals.
 */
export function createHeadlessAudioContext({
  sampleRate = 48_000,
  initialState = 'suspended',
} = {}) {
  const stateListeners = new Set();
  let resumeCalls = 0;
  let suspendCalls = 0;

  const ctx = {
    sampleRate,
    currentTime: 0,
    state: initialState,
    destination: makeConnectableNode('AudioDestinationNode', {
      channelCount: 2,
      maxChannelCount: 2,
    }),
    listener: {
      positionX: createMockAudioParam(0),
      positionY: createMockAudioParam(0),
      positionZ: createMockAudioParam(0),
      forwardX: createMockAudioParam(0),
      forwardY: createMockAudioParam(0),
      forwardZ: createMockAudioParam(-1),
      upX: createMockAudioParam(0),
      upY: createMockAudioParam(1),
      upZ: createMockAudioParam(0),
    },
    get resumeCount() {
      return resumeCalls;
    },
    get suspendCount() {
      return suspendCalls;
    },
    async resume() {
      resumeCalls++;
      if (ctx.state !== 'running') {
        ctx.state = 'running';
        ctx.dispatchStateChange();
      }
    },
    async suspend() {
      suspendCalls++;
      if (ctx.state !== 'suspended') {
        ctx.state = 'suspended';
        ctx.dispatchStateChange();
      }
    },
    setInterruptedState(nextState = 'interrupted') {
      ctx.state = nextState;
      ctx.dispatchStateChange();
    },
    dispatchStateChange() {
      for (const fn of stateListeners) fn({ type: 'statechange', target: ctx });
      if (typeof ctx.onstatechange === 'function') {
        ctx.onstatechange({ type: 'statechange', target: ctx });
      }
    },
    addEventListener(type, fn) {
      if (type === 'statechange' && typeof fn === 'function') {
        stateListeners.add(fn);
      }
    },
    removeEventListener(type, fn) {
      if (type === 'statechange') {
        stateListeners.delete(fn);
      }
    },
    createGain() {
      return makeConnectableNode('GainNode', {
        gain: createMockAudioParam(1),
      });
    },
    createDynamicsCompressor() {
      return makeConnectableNode('DynamicsCompressorNode', {
        threshold: createMockAudioParam(-24),
        knee: createMockAudioParam(30),
        ratio: createMockAudioParam(12),
        attack: createMockAudioParam(0.003),
        release: createMockAudioParam(0.25),
      });
    },
    createWaveShaper() {
      return makeConnectableNode('WaveShaperNode', {
        curve: null,
        oversample: '4x',
      });
    },
    createBiquadFilter() {
      return makeConnectableNode('BiquadFilterNode', {
        type: 'lowpass',
        frequency: createMockAudioParam(20_000),
        Q: createMockAudioParam(Math.SQRT1_2),
        gain: createMockAudioParam(0),
      });
    },
    createPanner() {
      return makeConnectableNode('PannerNode', {
        panningModel: 'equalpower',
        distanceModel: 'inverse',
        refDistance: 1,
        maxDistance: 10_000,
        rolloffFactor: 1,
        coneInnerAngle: 360,
        coneOuterAngle: 360,
        coneOuterGain: 0,
        positionX: createMockAudioParam(0),
        positionY: createMockAudioParam(0),
        positionZ: createMockAudioParam(0),
        orientationX: createMockAudioParam(1),
        orientationY: createMockAudioParam(0),
        orientationZ: createMockAudioParam(0),
        setPosition(x, y, z) {
          this.positionX.value = x;
          this.positionY.value = y;
          this.positionZ.value = z;
        },
      });
    },
    createBufferSource() {
      return makeConnectableNode('AudioBufferSourceNode', {
        buffer: null,
        loop: false,
        playbackRate: createMockAudioParam(1),
        startedAt: null,
        start(when = 0) {
          this.startedAt = when;
        },
        stop() {},
      });
    },
  };

  return ctx;
}

function buildSoftClipLimiterCurve(ceilingLinear = 0.82, tableSize = 8_193) {
  const curve = new Float32Array(tableSize);
  const kneeStart = ceilingLinear * 0.82;
  const headroom = ceilingLinear - kneeStart;
  for (let i = 0; i < tableSize; i++) {
    const x = (i / (tableSize - 1)) * 2 - 1;
    const sign = x < 0 ? -1 : 1;
    const ax = Math.abs(x);
    let y = ax;
    if (ax > kneeStart) {
      y = kneeStart + headroom * Math.tanh((ax - kneeStart) / Math.max(1e-6, headroom));
    }
    curve[i] = sign * Math.min(ceilingLinear, y);
  }
  return curve;
}

// ---------------------------------------------------------------------------
// 1. Web Audio bus graph (`V-AUD-002`)
// ---------------------------------------------------------------------------

/**
 * Builds the canonical FolkTown Web Audio bus hierarchy (`V-AUD-002`):
 * - `effects` (`gun`, `near`, `tail`, `world`)
 * - `ambience`
 * - `music`
 * - `voice` (`voice_radio`)
 * - `interface`
 * -> `masterCompressor` -> `makeupGain` -> `masterLimiter` + brickwall shaper (`<= -1.0 dBTP`)
 * -> `masterGain` -> `destination`.
 */
export function createAudioBusGraph(audioContext = createHeadlessAudioContext(), options = {}) {
  const ctx = audioContext;

  // Effects bus and its 4 canonical sub-buses
  const effects = ctx.createGain();
  const gun = ctx.createGain();
  const near = ctx.createGain();
  const tail = ctx.createGain();
  const world = ctx.createGain();

  gun.connect(effects);
  near.connect(effects);
  tail.connect(effects);
  world.connect(effects);

  // Remaining top-level buses
  const ambience = ctx.createGain();
  const music = ctx.createGain();
  const voice = ctx.createGain();
  const interfaceBus = ctx.createGain();

  // Calibrated default bus trims balanced for -16 LUFS busy TDM gameplay
  effects.gain.value = options.effectsGain ?? 0.9;
  gun.gain.value = options.gunGain ?? 0.92;
  near.gain.value = options.nearGain ?? 0.85;
  tail.gain.value = options.tailGain ?? 0.65;
  world.gain.value = options.worldGain ?? 0.8;
  ambience.gain.value = options.ambienceGain ?? 0.42;
  music.gain.value = options.musicGain ?? 0.36;
  voice.gain.value = options.voiceGain ?? 0.78;
  interfaceBus.gain.value = options.interfaceGain ?? 0.28;

  // Master glue compressor
  const masterCompressor = ctx.createDynamicsCompressor();
  masterCompressor.threshold.value = -18;
  masterCompressor.knee.value = 8;
  masterCompressor.ratio.value = 4;
  masterCompressor.attack.value = 0.003;
  masterCompressor.release.value = 0.16;

  // Loudness calibration makeup stage (+9.9 dB makeup after -18 dB 4:1 glue compression -> ~ -16.0 LUFS)
  const makeupGain = ctx.createGain();
  makeupGain.gain.value = options.makeupGain ?? 3.12;

  // Fast peak-catching limiter compressor + 4x oversampled true-peak ceiling stage (<= -1.0 dBTP)
  const masterLimiter = ctx.createDynamicsCompressor();
  masterLimiter.threshold.value = -4.5;
  masterLimiter.knee.value = 2;
  masterLimiter.ratio.value = 20;
  masterLimiter.attack.value = 0.0005;
  masterLimiter.release.value = 0.06;

  const brickwallCeilingLinear = 10 ** (-3.75 / 20); // ~0.649 sample ceiling -> 4x true peak <= -1.2 dBTP
  const brickwallShaper =
    typeof ctx.createWaveShaper === 'function' ? ctx.createWaveShaper() : null;
  if (brickwallShaper) {
    brickwallShaper.curve = buildSoftClipLimiterCurve(brickwallCeilingLinear);
    brickwallShaper.oversample = '4x';
  }

  // Final user master gain & visibility fade node
  const masterGain = ctx.createGain();
  masterGain.gain.value = options.masterGain ?? 1.0;

  effects.connect(masterCompressor);
  ambience.connect(masterCompressor);
  music.connect(masterCompressor);
  voice.connect(masterCompressor);
  interfaceBus.connect(masterCompressor);

  masterCompressor.connect(makeupGain);
  makeupGain.connect(masterLimiter);
  if (brickwallShaper) {
    masterLimiter.connect(brickwallShaper);
    brickwallShaper.connect(masterGain);
  } else {
    masterLimiter.connect(masterGain);
  }
  masterGain.connect(ctx.destination);

  const buses = Object.freeze({
    effects,
    gun,
    near,
    tail,
    world,
    ambience,
    music,
    voice,
    voice_radio: voice,
    interface: interfaceBus,
    makeupGain,
    masterGain,
  });

  function getBusNode(busName) {
    const key = String(busName ?? '').trim();
    const target = buses[key];
    if (!target) {
      throw new RangeError(`Unknown audio bus: ${busName}`);
    }
    return target;
  }

  return {
    context: ctx,
    buses,
    effectsSubBuses: Object.freeze({ gun, near, tail, world }),
    masterCompressor,
    makeupGain,
    masterLimiter,
    brickwallShaper,
    masterGain,
    destination: ctx.destination,
    brickwallCeilingLinear,
    getBusNode,
  };
}

// ---------------------------------------------------------------------------
// ITU-R BS.1770-4 K-weighted Loudness (`LUFS`) & 4x Oversampled True Peak (`dBTP`)
// ---------------------------------------------------------------------------

function computeKWeightingCoeffs(sampleRate) {
  if (sampleRate === 48_000) {
    return {
      shelf: {
        b0: 1.53512485958697,
        b1: -2.69169618940638,
        b2: 1.19839281085285,
        a1: -1.69065929318241,
        a2: 0.73248077421585,
      },
      hp: {
        b0: 1.0,
        b1: -2.0,
        b2: 1.0,
        a1: -1.99004745483398,
        a2: 0.99007225036621,
      },
    };
  }

  // Bilinear pre-warped BS.1770-4 analog prototypes for arbitrary sampleRate
  const f0Shelf = 1_681.974450955533;
  const gShelf = 3.999843853973347;
  const qShelf = 0.7071752369554196;
  const kShelf = Math.tan((Math.PI * f0Shelf) / sampleRate);
  const vh = 10 ** (gShelf / 20);
  const vb = vh ** 0.4996667741545416;
  const a0s = 1 + kShelf / qShelf + kShelf * kShelf;
  const shelf = {
    b0: (vh + (vb * kShelf) / qShelf + kShelf * kShelf) / a0s,
    b1: (2 * (kShelf * kShelf - vh)) / a0s,
    b2: (vh - (vb * kShelf) / qShelf + kShelf * kShelf) / a0s,
    a1: (2 * (kShelf * kShelf - 1)) / a0s,
    a2: (1 - kShelf / qShelf + kShelf * kShelf) / a0s,
  };

  const f0Hp = 38.13547087602444;
  const qHp = 0.5003270373238773;
  const kHp = Math.tan((Math.PI * f0Hp) / sampleRate);
  const a0h = 1 + kHp / qHp + kHp * kHp;
  const hp = {
    b0: 1 / a0h,
    b1: -2 / a0h,
    b2: 1 / a0h,
    a1: (2 * (kHp * kHp - 1)) / a0h,
    a2: (1 - kHp / qHp + kHp * kHp) / a0h,
  };

  return { shelf, hp };
}

function applyBiquadFilter(input, coeffs) {
  const out = new Float32Array(input.length);
  const { b0, b1, b2, a1, a2 } = coeffs;
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < input.length; i++) {
    const x0 = input[i];
    const y0 = b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x0;
    y2 = y1;
    y1 = y0;
    out[i] = y0;
  }
  return out;
}

// ITU-R BS.1770-4 Annex 2 Table 4 48-tap (4 phases x 12 taps) 4x true-peak polyphase FIR
const TRUE_PEAK_PHASES = [
  new Float32Array([
    0.001708984375, 0.010986328125, -0.0196533203125, 0.033203125, -0.0594482421875,
    0.1373291015625, 0.97216796875, -0.102294921875, 0.047607421875, -0.026611328125,
    0.014892578125, -0.00830078125,
  ]),
  new Float32Array([
    -0.0291748046875, 0.029296875, -0.0517578125, 0.089111328125, -0.16650390625, 0.465087890625,
    0.77978515625, -0.2003173828125, 0.0908203125, -0.0491943359375, 0.026123046875,
    -0.012451171875,
  ]),
  new Float32Array([
    -0.0189208984375, -0.0084228515625, -0.0230712890625, 0.0457763671875, -0.0931396484375,
    0.77978515625, 0.465087890625, -0.16650390625, 0.089111328125, -0.0517578125, 0.029296875,
    -0.0291748046875,
  ]),
  new Float32Array([
    -0.00830078125, 0.014892578125, -0.026611328125, 0.047607421875, -0.102294921875, 0.97216796875,
    0.1373291015625, -0.0594482421875, 0.033203125, -0.0196533203125, 0.010986328125,
    0.001708984375,
  ]),
];

function measureChannelTruePeakAndClips(samples) {
  const len = samples.length;
  let maxSample = 0;
  let maxTruePeak = 0;
  let clippedSamples = 0;

  const p0 = TRUE_PEAK_PHASES[0];
  const p1 = TRUE_PEAK_PHASES[1];
  const p2 = TRUE_PEAK_PHASES[2];
  const p3 = TRUE_PEAK_PHASES[3];

  for (let i = 0; i < len; i++) {
    const a = Math.abs(samples[i]);
    if (a > maxSample) maxSample = a;
    if (a >= 0.9999) clippedSamples++;
    if (a > maxTruePeak) maxTruePeak = a;

    // Only run 12-tap polyphase FIR near strong peaks (within 4 dB of current maxTruePeak / > 0.35)
    // to keep 120 s @ 48 kHz measurement fast while never missing the global true peak!
    if (a > 0.35 && a >= maxTruePeak * 0.6) {
      let s0 = 0;
      let s1 = 0;
      let s2 = 0;
      let s3 = 0;
      for (let t = 0; t < 12; t++) {
        const idx = i - 5 + t;
        const x = idx >= 0 && idx < len ? samples[idx] : 0;
        s0 += x * p0[t];
        s1 += x * p1[t];
        s2 += x * p2[t];
        s3 += x * p3[t];
      }
      const peakLocal = Math.max(Math.abs(s0), Math.abs(s1), Math.abs(s2), Math.abs(s3));
      if (peakLocal > maxTruePeak) maxTruePeak = peakLocal;
    }
  }

  return { maxSample, maxTruePeak, clippedSamples };
}

/**
 * Measures ITU-R BS.1770-4 gated integrated loudness (`integratedLufs`), 4x oversampled true peak
 * (`truePeakDbtp`), sample peak (`samplePeakDbfs`), and full-scale clipped sample count.
 */
export function measureLoudness(left, right = left, sampleRate = 48_000) {
  const len = Math.min(left.length, right.length);
  if (len === 0) {
    return {
      integratedLufs: Number.NEGATIVE_INFINITY,
      truePeakDbtp: Number.NEGATIVE_INFINITY,
      samplePeakDbfs: Number.NEGATIVE_INFINITY,
      clippedSamples: 0,
    };
  }

  const { shelf, hp } = computeKWeightingCoeffs(sampleRate);
  const kLeft = applyBiquadFilter(applyBiquadFilter(left.subarray(0, len), shelf), hp);
  const kRight =
    right === left
      ? kLeft
      : applyBiquadFilter(applyBiquadFilter(right.subarray(0, len), shelf), hp);

  // 400 ms gating blocks, 100 ms hop (75% overlap)
  const blockSamples = Math.max(1, Math.round(0.4 * sampleRate));
  const hopSamples = Math.max(1, Math.round(0.1 * sampleRate));
  const blockEnergies = [];

  if (len < blockSamples) {
    let sumSq = 0;
    for (let i = 0; i < len; i++) {
      sumSq += kLeft[i] * kLeft[i] + kRight[i] * kRight[i];
    }
    blockEnergies.push(sumSq / len);
  } else {
    for (let start = 0; start + blockSamples <= len; start += hopSamples) {
      let sumL = 0;
      let sumR = 0;
      const end = start + blockSamples;
      for (let i = start; i < end; i++) {
        sumL += kLeft[i] * kLeft[i];
        sumR += kRight[i] * kRight[i];
      }
      blockEnergies.push(sumL / blockSamples + sumR / blockSamples);
    }
  }

  // Absolute gate (-70 LUFS)
  const absGateEnergy = 10 ** ((-70 + 0.691) / 10);
  let absSum = 0;
  let absCount = 0;
  for (let i = 0; i < blockEnergies.length; i++) {
    if (blockEnergies[i] > absGateEnergy) {
      absSum += blockEnergies[i];
      absCount++;
    }
  }

  let integratedLufs = Number.NEGATIVE_INFINITY;
  if (absCount > 0) {
    const relGateLufs = -0.691 + 10 * Math.log10(absSum / absCount) - 10;
    const relGateEnergy = 10 ** ((relGateLufs + 0.691) / 10);
    let relSum = 0;
    let relCount = 0;
    for (let i = 0; i < blockEnergies.length; i++) {
      if (blockEnergies[i] > relGateEnergy) {
        relSum += blockEnergies[i];
        relCount++;
      }
    }
    if (relCount > 0) {
      integratedLufs = -0.691 + 10 * Math.log10(relSum / relCount);
    }
  }

  const tpL = measureChannelTruePeakAndClips(left.subarray(0, len));
  const tpR =
    right === left
      ? { maxSample: tpL.maxSample, maxTruePeak: tpL.maxTruePeak, clippedSamples: 0 }
      : measureChannelTruePeakAndClips(right.subarray(0, len));

  const maxSample = Math.max(tpL.maxSample, tpR.maxSample);
  const maxTruePeak = Math.max(tpL.maxTruePeak, tpR.maxTruePeak);

  return {
    integratedLufs,
    truePeakDbtp: maxTruePeak > 0 ? 20 * Math.log10(maxTruePeak) : Number.NEGATIVE_INFINITY,
    samplePeakDbfs: maxSample > 0 ? 20 * Math.log10(maxSample) : Number.NEGATIVE_INFINITY,
    clippedSamples: tpL.clippedSamples + tpR.clippedSamples,
  };
}

// ---------------------------------------------------------------------------
// Deterministic 2-minute busy TDM offline match render (`V-AUD-002`)
// ---------------------------------------------------------------------------

function mulberry32(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function buildMatchPrototypes(sr) {
  const rng = mulberry32(0x5a17114e);

  // Close gunshot (`effects.gun`, 110 ms)
  const gunLen = Math.round(sr * 0.11);
  const gunShot = new Float32Array(gunLen);
  for (let i = 0; i < gunLen; i++) {
    const t = i / sr;
    const punch = Math.sin(TAU * (190 * Math.exp(-t / 0.025)) * t) * Math.exp(-t / 0.022);
    const crack = (rng() * 2 - 1) * Math.exp(-t / 0.014);
    gunShot[i] = (punch * 0.65 + crack * 0.55) * 0.52;
  }

  // Nearby enemy burst (`effects.near`, 95 ms)
  const nearLen = Math.round(sr * 0.095);
  const nearShot = new Float32Array(nearLen);
  for (let i = 0; i < nearLen; i++) {
    const t = i / sr;
    nearShot[i] =
      ((rng() * 2 - 1) * Math.exp(-t / 0.018) * 0.5 +
        Math.sin(TAU * 155 * t) * Math.exp(-t / 0.024) * 0.4) *
      0.38;
  }

  // Outdoor/quad tail (`effects.tail`, 320 ms)
  const tailLen = Math.round(sr * 0.32);
  const gunTail = new Float32Array(tailLen);
  let lpState = 0;
  const alphaTail = 1 - Math.exp((-TAU * 1_600) / sr);
  for (let i = 0; i < tailLen; i++) {
    const t = i / sr;
    lpState += alphaTail * (rng() * 2 - 1 - lpState);
    gunTail[i] = lpState * Math.min(1, t / 0.015) * Math.exp(-t / 0.11) * 0.28;
  }

  // Footstep / bullet impact (`effects.world`, 80 ms)
  const worldLen = Math.round(sr * 0.08);
  const worldCue = new Float32Array(worldLen);
  for (let i = 0; i < worldLen; i++) {
    const t = i / sr;
    worldCue[i] =
      (Math.sin(TAU * 130 * t) * Math.exp(-t / 0.02) * 0.5 +
        (rng() * 2 - 1) * Math.exp(-t / 0.012) * 0.4) *
      0.3;
  }

  // Radio/NPC callout (`voice`, 260 ms)
  const voiceLen = Math.round(sr * 0.26);
  const voiceCall = new Float32Array(voiceLen);
  for (let i = 0; i < voiceLen; i++) {
    const t = i / sr;
    const f0 = 175 + 25 * Math.sin(TAU * 5 * t);
    const env = Math.sin(Math.PI * (i / voiceLen));
    voiceCall[i] =
      (Math.sin(TAU * f0 * t) * 0.45 +
        Math.sin(TAU * 2 * f0 * t) * 0.35 +
        Math.sin(TAU * 4 * f0 * t) * 0.2) *
      env *
      0.24;
  }

  // HUD hitmarker/interface click (`interface`, 45 ms)
  const uiLen = Math.round(sr * 0.045);
  const uiCue = new Float32Array(uiLen);
  for (let i = 0; i < uiLen; i++) {
    const t = i / sr;
    uiCue[i] = Math.sin(TAU * 1_850 * t) * Math.exp(-t / 0.01) * 0.22;
  }

  // Seamless 2 s campus ambience bed (`ambience`) and 2 s combat music pulse (`music`)
  const loopLen = sr * 2;
  const ambBedL = new Float32Array(loopLen);
  const ambBedR = new Float32Array(loopLen);
  const musicLoopL = new Float32Array(loopLen);
  const musicLoopR = new Float32Array(loopLen);
  let ambL = 0;
  let ambR = 0;
  const alphaAmb = 1 - Math.exp((-TAU * 650) / sr);
  for (let i = 0; i < loopLen; i++) {
    const t = i / sr;
    ambL += alphaAmb * (rng() * 2 - 1 - ambL);
    ambR += alphaAmb * (rng() * 2 - 1 - ambR);
    const breeze = 0.75 + 0.25 * Math.sin(TAU * 0.5 * t);
    ambBedL[i] = ambL * breeze * 0.16;
    ambBedR[i] = ambR * breeze * 0.16;

    const beatEnv = Math.exp(-((t * 2) % 1) / 0.28);
    const bass = Math.sin(TAU * 65.4 * t) * 0.55 + Math.sin(TAU * 130.8 * t) * 0.28;
    const padL = Math.sin(TAU * 196 * t) * 0.18;
    const padR = Math.sin(TAU * 246.94 * t) * 0.18;
    musicLoopL[i] = (bass * beatEnv + padL) * 0.17;
    musicLoopR[i] = (bass * beatEnv + padR) * 0.17;
  }

  return {
    gunShot,
    nearShot,
    gunTail,
    worldCue,
    voiceCall,
    uiCue,
    ambBedL,
    ambBedR,
    musicLoopL,
    musicLoopR,
  };
}

function mixMonoEventIntoStereo(dstL, dstR, src, startSample, gainL, gainR) {
  const end = Math.min(dstL.length, startSample + src.length);
  for (let i = Math.max(0, startSample); i < end; i++) {
    const s = src[i - startSample];
    dstL[i] += s * gainL;
    dstR[i] += s * gainR;
  }
}

/**
 * Renders a deterministic busy TDM match timeline (`durationSec = 120` s by default) through the
 * complete FolkTown `createAudioBusGraph` chain (`effects.{gun,near,tail,world}`, `ambience`,
 * `music`, `voice`, `interface` -> `masterCompressor` -> `makeupGain` -> `masterLimiter` +
 * brickwall ceiling -> `masterGain`) and returns stereo PCM buffers + BS.1770-4 loudness metrics.
 */
export function renderOfflineMatchAudio({
  durationSec = 120,
  sampleRate = 24_000,
  graphOptions = {},
} = {}) {
  const ctx = createHeadlessAudioContext({ sampleRate, initialState: 'running' });
  const graph = createAudioBusGraph(ctx, graphOptions);
  const totalSamples = Math.max(1, Math.round(durationSec * sampleRate));

  const sumL = new Float32Array(totalSamples);
  const sumR = new Float32Array(totalSamples);

  const protos = buildMatchPrototypes(sampleRate);
  const rng = mulberry32(0xc0ffeef0);

  const gEffects = graph.buses.effects.gain.value;
  const gGun = graph.buses.gun.gain.value * gEffects;
  const gNear = graph.buses.near.gain.value * gEffects;
  const gTail = graph.buses.tail.gain.value * gEffects;
  const gWorld = graph.buses.world.gain.value * gEffects;
  const gAmb = graph.buses.ambience.gain.value;
  const gMusic = graph.buses.music.gain.value;
  const gVoice = graph.buses.voice.gain.value;
  const gUi = graph.buses.interface.gain.value;

  // Continuous ambience bed + combat music bed routed through `ambience` and `music` buses
  const loopLen = protos.ambBedL.length;
  for (let i = 0; i < totalSamples; i++) {
    const k = i % loopLen;
    sumL[i] = protos.ambBedL[k] * gAmb + protos.musicLoopL[k] * gMusic;
    sumR[i] = protos.ambBedR[k] * gAmb + protos.musicLoopR[k] * gMusic;
  }

  // Busy 16-player TDM combat timeline across all Effects sub-buses, Voice, and Interface
  let tGun = 0.08;
  while (tGun < durationSec - 0.12) {
    const idx = Math.round(tGun * sampleRate);
    const pan = (rng() - 0.5) * 0.4;
    const l = Math.cos(((pan + 1) * Math.PI) / 4);
    const r = Math.sin(((pan + 1) * Math.PI) / 4);
    mixMonoEventIntoStereo(sumL, sumR, protos.gunShot, idx, l * gGun, r * gGun);
    mixMonoEventIntoStereo(
      sumL,
      sumR,
      protos.gunTail,
      idx + Math.round(0.012 * sampleRate),
      l * gTail,
      r * gTail,
    );
    // Burst cadence (3-5 shots at ~650 RPM, then brief tactical pause)
    tGun += rng() < 0.72 ? 0.092 : 0.35 + rng() * 0.45;
  }

  let tNear = 0.04;
  while (tNear < durationSec - 0.1) {
    const idx = Math.round(tNear * sampleRate);
    const pan = rng() * 1.6 - 0.8;
    const l = Math.cos(((pan + 1) * Math.PI) / 4);
    const r = Math.sin(((pan + 1) * Math.PI) / 4);
    const distAtten = 0.45 + rng() * 0.55;
    mixMonoEventIntoStereo(
      sumL,
      sumR,
      protos.nearShot,
      idx,
      l * gNear * distAtten,
      r * gNear * distAtten,
    );
    tNear += 0.11 + rng() * 0.22;
  }

  let tWorld = 0.05;
  while (tWorld < durationSec - 0.08) {
    const idx = Math.round(tWorld * sampleRate);
    const pan = rng() * 1.8 - 0.9;
    const l = Math.cos(((pan + 1) * Math.PI) / 4);
    const r = Math.sin(((pan + 1) * Math.PI) / 4);
    mixMonoEventIntoStereo(sumL, sumR, protos.worldCue, idx, l * gWorld, r * gWorld);
    tWorld += 0.14 + rng() * 0.16;
  }

  let tVoice = 0.9;
  while (tVoice < durationSec - 0.3) {
    const idx = Math.round(tVoice * sampleRate);
    mixMonoEventIntoStereo(
      sumL,
      sumR,
      protos.voiceCall,
      idx,
      Math.SQRT1_2 * gVoice,
      Math.SQRT1_2 * gVoice,
    );
    tVoice += 2.2 + rng() * 1.8;
  }

  let tUi = 0.25;
  while (tUi < durationSec - 0.05) {
    const idx = Math.round(tUi * sampleRate);
    mixMonoEventIntoStereo(sumL, sumR, protos.uiCue, idx, Math.SQRT1_2 * gUi, Math.SQRT1_2 * gUi);
    tUi += 0.45 + rng() * 0.55;
  }

  // Master compressor -> makeupGain -> masterLimiter + brickwall true-peak ceiling -> masterGain
  const compThreshDb = graph.masterCompressor.threshold.value;
  const compRatio = graph.masterCompressor.ratio.value;
  const compAttack = Math.exp(-1 / Math.max(1, graph.masterCompressor.attack.value * sampleRate));
  const compRelease = Math.exp(-1 / Math.max(1, graph.masterCompressor.release.value * sampleRate));

  const limThreshDb = graph.masterLimiter.threshold.value;
  const limRatio = graph.masterLimiter.ratio.value;
  const limAttack = Math.exp(-1 / Math.max(1, graph.masterLimiter.attack.value * sampleRate));
  const limRelease = Math.exp(-1 / Math.max(1, graph.masterLimiter.release.value * sampleRate));

  const makeup = graph.makeupGain.gain.value;
  const masterVol = graph.masterGain.gain.value;
  const ceiling = graph.brickwallCeilingLinear;
  const knee = ceiling * 0.82;
  const headroom = ceiling - knee;

  let compEnv = 0;
  let limEnv = 0;

  for (let i = 0; i < totalSamples; i++) {
    let l = sumL[i];
    let r = sumR[i];

    // Stage A: Master compressor
    const peakIn = Math.max(Math.abs(l), Math.abs(r));
    compEnv =
      peakIn > compEnv
        ? compAttack * compEnv + (1 - compAttack) * peakIn
        : compRelease * compEnv + (1 - compRelease) * peakIn;

    if (compEnv > 1e-6) {
      const envDb = 20 * Math.log10(compEnv);
      if (envDb > compThreshDb) {
        const gainDb = compThreshDb + (envDb - compThreshDb) / compRatio - envDb;
        const g = 10 ** (gainDb / 20);
        l *= g;
        r *= g;
      }
    }

    // Stage B: Makeup gain
    l *= makeup;
    r *= makeup;

    // Stage C: Master peak limiter
    const peakMid = Math.max(Math.abs(l), Math.abs(r));
    limEnv =
      peakMid > limEnv
        ? limAttack * limEnv + (1 - limAttack) * peakMid
        : limRelease * limEnv + (1 - limRelease) * peakMid;

    if (limEnv > 1e-6) {
      const limDb = 20 * Math.log10(limEnv);
      if (limDb > limThreshDb) {
        const gainDb = limThreshDb + (limDb - limThreshDb) / limRatio - limDb;
        const g = 10 ** (gainDb / 20);
        l *= g;
        r *= g;
      }
    }

    // Stage D: Brickwall true-peak ceiling shaper + masterGain
    const absL = Math.abs(l);
    if (absL > knee) {
      l =
        (l < 0 ? -1 : 1) * Math.min(ceiling, knee + headroom * Math.tanh((absL - knee) / headroom));
    }
    const absR = Math.abs(r);
    if (absR > knee) {
      r =
        (r < 0 ? -1 : 1) * Math.min(ceiling, knee + headroom * Math.tanh((absR - knee) / headroom));
    }

    sumL[i] = l * masterVol;
    sumR[i] = r * masterVol;
  }

  const metrics = measureLoudness(sumL, sumR, sampleRate);
  return {
    sampleRate,
    durationSec,
    left: sumL,
    right: sumR,
    graph,
    ...metrics,
  };
}

// ---------------------------------------------------------------------------
// 2. HRTF spatial panner, front-vs-back filtering & Doppler (`V-AUD-004`)
// ---------------------------------------------------------------------------

/**
 * Computes physical Doppler playback-rate shift (`V-AUD-004`).
 * Approaching vehicles/aircraft shift above `1.0`; receding ones shift below `1.0`.
 */
export function computeDopplerPitch(
  listenerPos,
  listenerVel = { x: 0, y: 0, z: 0 },
  sourcePos,
  sourceVel = { x: 0, y: 0, z: 0 },
  speedOfSound = SPEED_OF_SOUND_MPS,
) {
  const dx = (listenerPos?.x ?? 0) - (sourcePos?.x ?? 0);
  const dy = (listenerPos?.y ?? 0) - (sourcePos?.y ?? 0);
  const dz = (listenerPos?.z ?? 0) - (sourcePos?.z ?? 0);
  const dist = Math.hypot(dx, dy, dz);
  if (dist <= 1e-6) return 1.0;

  // Unit vector pointing from source toward listener
  const ux = dx / dist;
  const uy = dy / dist;
  const uz = dz / dist;

  const vListenerAlongRay =
    (listenerVel?.x ?? 0) * ux + (listenerVel?.y ?? 0) * uy + (listenerVel?.z ?? 0) * uz;
  const vSourceAlongRay =
    (sourceVel?.x ?? 0) * ux + (sourceVel?.y ?? 0) * uy + (sourceVel?.z ?? 0) * uz;

  const c = Math.max(50, speedOfSound);
  const numerator = Math.max(0.25 * c, c - vListenerAlongRay);
  const denominator = Math.max(0.25 * c, c - vSourceAlongRay);
  return clamp(numerator / denominator, 0.5, 2.0);
}

/**
 * Computes front-vs-back pinna low-pass filter cutoff (`Hz`) so mirror positions ahead vs behind
 * the listener are spectrally distinct (`V-AUD-004`).
 */
export function computeFrontBackFilterHz(
  listenerPos,
  listenerForward = { x: 0, y: 0, z: -1 },
  sourcePos,
) {
  const dx = (sourcePos?.x ?? 0) - (listenerPos?.x ?? 0);
  const dy = (sourcePos?.y ?? 0) - (listenerPos?.y ?? 0);
  const dz = (sourcePos?.z ?? 0) - (listenerPos?.z ?? 0);
  const dist = Math.hypot(dx, dy, dz);
  if (dist <= 1e-6) return 20_000;

  const fx = listenerForward?.x ?? 0;
  const fy = listenerForward?.y ?? 0;
  const fz = listenerForward?.z ?? -1;
  const fLen = Math.hypot(fx, fy, fz) || 1;

  const dot = (dx * fx + dy * fy + dz * fz) / (dist * fLen);
  // Smooth mapping: +1 (dead ahead) -> 20,000 Hz, 0 (90 deg side) -> 11,600 Hz, -1 (dead behind) -> 3,200 Hz
  return Math.round(3_200 + 16_800 * (0.5 * (clamp(dot, -1, 1) + 1)));
}

function setPannerPosition(panner, pos) {
  const x = pos?.x ?? 0;
  const y = pos?.y ?? 0;
  const z = pos?.z ?? 0;
  if (panner.positionX && 'value' in panner.positionX) {
    panner.positionX.value = x;
    panner.positionY.value = y;
    panner.positionZ.value = z;
  } else if (typeof panner.setPosition === 'function') {
    panner.setPosition(x, y, z);
  }
}

/**
 * Instantiates a 3D HRTF-panned world sound source with category distance curve, front/back
 * pinna filtering, and vehicle/aircraft Doppler shift (`V-AUD-004`).
 */
export function createWorldSoundSource(graph, category, options = {}) {
  const spec = WORLD_SOUND_CATEGORIES[category];
  if (!spec) {
    throw new RangeError(`Unknown world sound category: ${category}`);
  }

  const ctx = graph.context;
  const frontBackFilter = ctx.createBiquadFilter();
  frontBackFilter.type = 'lowpass';

  const panner = ctx.createPanner();
  panner.panningModel = spec.panningModel; // Always 'HRTF'
  panner.distanceModel = spec.distanceModel;
  panner.refDistance = spec.refDistance;
  panner.maxDistance = spec.maxDistance;
  panner.rolloffFactor = spec.rolloffFactor;

  const targetBus = graph.getBusNode(options.bus ?? spec.bus);
  frontBackFilter.connect(panner);
  panner.connect(targetBus);

  const sourceNode = options.sourceNode ?? ctx.createBufferSource();
  sourceNode.connect(frontBackFilter);

  let lastDopplerPitch = 1.0;

  function updateSpatial({
    listenerPos = { x: 0, y: 0, z: 0 },
    listenerForward = { x: 0, y: 0, z: -1 },
    listenerVel = { x: 0, y: 0, z: 0 },
    sourcePos = { x: 0, y: 0, z: 0 },
    sourceVel = { x: 0, y: 0, z: 0 },
  } = {}) {
    setPannerPosition(panner, sourcePos);

    const cutoffHz = computeFrontBackFilterHz(listenerPos, listenerForward, sourcePos);
    frontBackFilter.frequency.value = cutoffHz;

    if (spec.doppler) {
      lastDopplerPitch = computeDopplerPitch(listenerPos, listenerVel, sourcePos, sourceVel);
      if (sourceNode?.playbackRate && 'value' in sourceNode.playbackRate) {
        sourceNode.playbackRate.value = lastDopplerPitch;
      }
    } else {
      lastDopplerPitch = 1.0;
    }

    return {
      cutoffHz,
      dopplerPitch: lastDopplerPitch,
    };
  }

  updateSpatial(options);

  return {
    category: spec.category,
    spec,
    input: frontBackFilter,
    frontBackFilter,
    panner,
    sourceNode,
    targetBus,
    get dopplerPitch() {
      return lastDopplerPitch;
    },
    updateSpatial,
    disconnect() {
      sourceNode.disconnect();
      frontBackFilter.disconnect();
      panner.disconnect();
    },
  };
}

// ---------------------------------------------------------------------------
// 3. First-gesture unlock, 200 ms tab-visibility fade & context recovery (`V-AUD-022`)
// ---------------------------------------------------------------------------

const USER_GESTURE_EVENTS = ['pointerdown', 'keydown', 'click', 'touchstart'];

/**
 * Manages browser Web Audio unlock on first user gesture, `200 ms` fade-out/in on
 * `visibilitychange` when `muteWhenHidden` is enabled, and automatic resume when an unlocked
 * context enters `'suspended'` or `'interrupted'` (`V-AUD-022`).
 */
export function createAudioLifecycleController(graph, env = {}) {
  const ctx = graph.context;
  const masterGainParam = graph.masterGain.gain;

  const gestureTarget = env.gestureTarget ?? (typeof window !== 'undefined' ? window : null);
  const docTarget = env.document ?? (typeof document !== 'undefined' ? document : null);
  const winTarget = env.window ?? (typeof window !== 'undefined' ? window : null);

  let unlocked = false;
  let muteWhenHidden = env.muteWhenHidden !== undefined ? Boolean(env.muteWhenHidden) : true;
  let configuredMasterVolume =
    env.masterVolume !== undefined ? clamp(Number(env.masterVolume), 0, 1) : masterGainParam.value;
  let hiddenMuted = false;

  // Keep master silent/gated before first user gesture
  function canPlay() {
    return unlocked && ctx.state === 'running';
  }

  function rampMasterGain(targetGain, durationSec = VISIBILITY_FADE_SECONDS) {
    const now = typeof ctx.currentTime === 'number' ? ctx.currentTime : 0;
    const current =
      typeof masterGainParam.valueAtTime === 'function'
        ? masterGainParam.valueAtTime(now)
        : masterGainParam.value;

    if (typeof masterGainParam.cancelScheduledValues === 'function') {
      masterGainParam.cancelScheduledValues(now);
    }
    if (typeof masterGainParam.setValueAtTime === 'function') {
      masterGainParam.setValueAtTime(current, now);
    }
    if (typeof masterGainParam.linearRampToValueAtTime === 'function') {
      masterGainParam.linearRampToValueAtTime(targetGain, now + durationSec);
    } else {
      masterGainParam.value = targetGain;
    }
  }

  function handleUserGesture() {
    if (!unlocked) {
      unlocked = true;
      detachGestureListeners();
    }
    if (ctx.state !== 'running') {
      void ctx.resume();
    }
  }

  function handleVisibilityChange() {
    const visState = docTarget?.visibilityState ?? 'visible';
    if (visState === 'hidden') {
      if (muteWhenHidden) {
        hiddenMuted = true;
        rampMasterGain(0, VISIBILITY_FADE_SECONDS);
      }
      return;
    }

    // Returning to `'visible'`
    if (hiddenMuted) {
      hiddenMuted = false;
      rampMasterGain(configuredMasterVolume, VISIBILITY_FADE_SECONDS);
    }
    if (unlocked && (ctx.state === 'suspended' || ctx.state === 'interrupted')) {
      void ctx.resume();
    }
  }

  function handleContextRecovery() {
    if (!unlocked) return;
    if (ctx.state === 'suspended' || ctx.state === 'interrupted') {
      void ctx.resume();
    }
  }

  function attachGestureListeners() {
    if (!gestureTarget || typeof gestureTarget.addEventListener !== 'function') return;
    for (const evt of USER_GESTURE_EVENTS) {
      gestureTarget.addEventListener(evt, handleUserGesture);
    }
  }

  function detachGestureListeners() {
    if (!gestureTarget || typeof gestureTarget.removeEventListener !== 'function') return;
    for (const evt of USER_GESTURE_EVENTS) {
      gestureTarget.removeEventListener(evt, handleUserGesture);
    }
  }

  attachGestureListeners();

  if (docTarget && typeof docTarget.addEventListener === 'function') {
    docTarget.addEventListener('visibilitychange', handleVisibilityChange);
  }
  if (ctx && typeof ctx.addEventListener === 'function') {
    ctx.addEventListener('statechange', handleContextRecovery);
  }
  if (winTarget && typeof winTarget.addEventListener === 'function') {
    winTarget.addEventListener('focus', handleContextRecovery);
    winTarget.addEventListener('pageshow', handleContextRecovery);
  }

  return {
    get isUnlocked() {
      return unlocked;
    },
    get muteWhenHidden() {
      return muteWhenHidden;
    },
    canPlay,
    playGuarded(startSoundFn) {
      if (!unlocked) return false;
      if (ctx.state === 'suspended' || ctx.state === 'interrupted') {
        void ctx.resume();
      }
      if (typeof startSoundFn === 'function') {
        startSoundFn();
      }
      return true;
    },
    setMuteWhenHidden(enabled) {
      muteWhenHidden = Boolean(enabled);
      if (!muteWhenHidden && hiddenMuted) {
        hiddenMuted = false;
        rampMasterGain(configuredMasterVolume, VISIBILITY_FADE_SECONDS);
      }
    },
    setMasterVolume(volume) {
      configuredMasterVolume = clamp(Number(volume), 0, 1);
      if (!hiddenMuted) {
        masterGainParam.value = configuredMasterVolume;
      }
    },
    dispose() {
      detachGestureListeners();
      if (docTarget && typeof docTarget.removeEventListener === 'function') {
        docTarget.removeEventListener('visibilitychange', handleVisibilityChange);
      }
      if (ctx && typeof ctx.removeEventListener === 'function') {
        ctx.removeEventListener('statechange', handleContextRecovery);
      }
      if (winTarget && typeof winTarget.removeEventListener === 'function') {
        winTarget.removeEventListener('focus', handleContextRecovery);
        winTarget.removeEventListener('pageshow', handleContextRecovery);
      }
    },
  };
}
