// Deterministic performance scenario definitions S1–S8 and V-PERF budgets (V-PERF-006, V-PERF-007).
// Coordinates are in the Bell-Tower-centred campus frame (data/campus.json: x east, z south, y up, metres).

export const SCENARIO_IDS = ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8'];

export const PERF_BUDGETS = {
  minDurationSec: 300,
  // V-PERF-009: Frame floor at Medium on the baseline M1 Air 16 GB
  avgFpsMin: 60,
  pct1sGe45Min: 99,
  min1sFpsMin: 30,
  // V-PERF-020: Hitch budget
  framesOver100msMax: 0,
  framesOver50msPer10mMax: 5,
  spawnFramesOver50msMax: 0,
  // V-PERF-024: Rendering budgets at Medium
  maxDrawsMax: 800,
  maxShadowDrawsMax: 250,
  maxTrianglesMax: 3_000_000,
  // V-PERF-025 & V-PERF-027: Memory ceilings at Medium (MB)
  peakTabMemoryMbMax: 3072,
  peakHeapMbMax: 1024,
  peakGpuTexMbMax: 1024,
  // V-PERF-005: Total suite wall-clock limit on the baseline machine (minutes)
  maxSuiteMinutes: 60,
};

const S1_LANDMARKS = [
  'armory',
  'mackey',
  'slayter',
  'belltower',
  'walc',
  'union',
  'stewart',
  'bechtel',
  'cary-quad',
];

const S1_ROUTE = [
  { t: 0, landmark: 'armory', x: -187, y: 1.7, z: -81, tx: -175, ty: 4, tz: -120 },
  { t: 38, landmark: 'mackey', x: -217, y: 1.7, z: -593, tx: -174, ty: 8, tz: -671 },
  { t: 75, landmark: 'slayter', x: -721, y: 1.7, z: -510, tx: -772, ty: 12, tz: -575 },
  { t: 112, landmark: 'belltower', x: -18, y: 1.7, z: 22, tx: 0, ty: 18, tz: 1 },
  { t: 150, landmark: 'walc', x: 45, y: 1.7, z: -2, tx: 70, ty: 10, tz: -2 },
  { t: 188, landmark: 'union', x: 205, y: 1.7, z: 225, tx: 243, ty: 10, tz: 268 },
  { t: 225, landmark: 'stewart', x: 92, y: 1.7, z: 245, tx: 117, ty: 9, tz: 245 },
  { t: 262, landmark: 'bechtel', x: -380, y: 1.7, z: -23, tx: -404, ty: 8, tz: -23 },
  { t: 300, landmark: 'cary-quad', x: -330, y: 1.7, z: -535, tx: -330, ty: 9, tz: -570 },
];

export const SCENARIOS = [
  {
    id: 'S1',
    name: 'Campus walk',
    vision: ['V-PERF-006', 'V-PERF-007', 'V-PERF-009', 'V-PERF-018'],
    durationSec: 300,
    quality: 'medium',
    seed: 20261201,
    timeOfDay: '15:00',
    weather: 'clear',
    mode: 'walk',
    landmarks: [...S1_LANDMARKS],
    population: {
      humanPlayers: 1,
      remoteClients: 0,
      bots: 0,
      civilians: false,
      traffic: false,
      quests: 'none',
      destruction: false,
      vehicles: [],
    },
    route: S1_ROUTE.map((wp) => ({ ...wp })),
  },
  {
    id: 'S2',
    name: 'Full online match',
    vision: ['V-PERF-006', 'V-PERF-007', 'V-PERF-009', 'V-PERF-011'],
    durationSec: 300,
    quality: 'medium',
    seed: 20261202,
    timeOfDay: '14:00',
    weather: 'clear',
    mode: 'tdm',
    landmarks: ['belltower', 'walc', 'memorial-mall', 'stewart'],
    population: {
      humanPlayers: 16,
      remoteClients: 15,
      benchDriver: 'pnpm net:bench',
      opponentsInViewSec: 60,
      bots: 0,
      civilians: false,
      traffic: false,
      quests: 'none',
      destruction: false,
      vehicles: [],
    },
    route: [
      { t: 0, landmark: 'belltower', x: -12, y: 1.7, z: 18, tx: 20, ty: 2, tz: 10 },
      {
        t: 60,
        landmark: 'memorial-mall',
        x: -20,
        y: 1.7,
        z: 140,
        tx: -10,
        ty: 2,
        tz: 210,
        action: 'hold-15-opponents-in-view-start',
      },
      {
        t: 120,
        landmark: 'memorial-mall',
        x: -16,
        y: 1.7,
        z: 155,
        tx: 5,
        ty: 2,
        tz: 215,
        action: 'hold-15-opponents-in-view-end',
      },
      { t: 180, landmark: 'walc', x: 52, y: 1.7, z: 12, tx: 75, ty: 3, tz: -4 },
      { t: 240, landmark: 'stewart', x: 88, y: 1.7, z: 232, tx: 117, ty: 3, tz: 248 },
      { t: 300, landmark: 'belltower', x: 0, y: 1.7, z: 25, tx: 0, ty: 6, tz: 1 },
    ],
  },
  {
    id: 'S3',
    name: '128 bots',
    vision: ['V-PERF-006', 'V-PERF-007', 'V-PERF-009', 'V-PERF-012'],
    durationSec: 300,
    quality: 'medium',
    seed: 20261203,
    timeOfDay: '13:00',
    weather: 'clear',
    mode: 'ffa',
    landmarks: ['memorial-mall', 'belltower', 'walc', 'stewart', 'armory'],
    population: {
      humanPlayers: 1,
      remoteClients: 0,
      bots: 128,
      civilians: false,
      traffic: false,
      quests: 'none',
      destruction: false,
      vehicles: [],
    },
    route: [
      { t: 0, landmark: 'memorial-mall', x: -20, y: 1.7, z: 180, tx: 0, ty: 2, tz: 90 },
      { t: 75, landmark: 'belltower', x: -10, y: 1.7, z: 15, tx: 30, ty: 2, tz: 0 },
      { t: 150, landmark: 'walc', x: 60, y: 1.7, z: 10, tx: 80, ty: 2, tz: -15 },
      { t: 225, landmark: 'stewart', x: 95, y: 1.7, z: 240, tx: 130, ty: 2, tz: 255 },
      { t: 300, landmark: 'armory', x: -175, y: 1.7, z: -70, tx: -195, ty: 2, tz: -90 },
    ],
  },
  {
    id: 'S4',
    name: 'Full Free Roam',
    vision: ['V-PERF-006', 'V-PERF-007', 'V-PERF-009', 'V-PERF-013', 'V-PERF-015'],
    durationSec: 300,
    quality: 'medium',
    seed: 20261204,
    timeOfDay: '10:50',
    weather: 'rain',
    mode: 'free_roam',
    landmarks: ['memorial-mall', 'walc', 'belltower', 'stewart', 'union'],
    population: {
      humanPlayers: 1,
      remoteClients: 0,
      bots: 0,
      civilians: true,
      traffic: true,
      classChange: '10:50',
      quests: 'non_combat',
      destruction: false,
      vehicles: ['bus', 'sedan', 'bicycle'],
    },
    route: [
      { t: 0, landmark: 'memorial-mall', x: -20, y: 1.7, z: 240, tx: -10, ty: 2, tz: 120 },
      { t: 75, landmark: 'walc', x: 58, y: 1.7, z: 0, tx: 75, ty: 3, tz: -4 },
      { t: 150, landmark: 'belltower', x: 0, y: 1.7, z: 16, tx: 0, ty: 10, tz: 1 },
      { t: 225, landmark: 'stewart', x: 110, y: 1.7, z: 280, tx: 160, ty: 2, tz: 340 },
      { t: 300, landmark: 'union', x: 215, y: 1.7, z: 310, tx: 290, ty: 2, tz: 365 },
    ],
  },
  {
    id: 'S5',
    name: 'Sandbox destruction',
    vision: ['V-PERF-006', 'V-PERF-007', 'V-PERF-009', 'V-PERF-014'],
    durationSec: 300,
    quality: 'medium',
    seed: 20261205,
    timeOfDay: '16:00',
    weather: 'clear',
    mode: 'sandbox',
    landmarks: ['stewart', 'union'],
    population: {
      humanPlayers: 1,
      remoteClients: 0,
      bots: 32,
      civilians: false,
      traffic: false,
      quests: 'combat',
      destruction: true,
      sustainedFireAndGrenades: true,
      vehicles: [],
    },
    route: [
      {
        t: 0,
        landmark: 'stewart',
        x: 42,
        y: 1.7,
        z: 248,
        tx: 95,
        ty: 4,
        tz: 245,
        action: 'breach-windows-and-props',
      },
      {
        t: 100,
        landmark: 'stewart',
        x: 155,
        y: 1.7,
        z: 252,
        tx: 195,
        ty: 5,
        tz: 258,
        action: 'sustained-gunfire-grenades',
      },
      {
        t: 200,
        landmark: 'union',
        x: 205,
        y: 1.7,
        z: 225,
        tx: 243,
        ty: 6,
        tz: 268,
        action: 'courtyard-prop-destruction',
      },
      {
        t: 300,
        landmark: 'union',
        x: 235,
        y: 1.7,
        z: 305,
        tx: 180,
        ty: 4,
        tz: 265,
        action: 'debris-cap-steady-state',
      },
    ],
  },
  {
    id: 'S6',
    name: 'Interiors',
    vision: ['V-PERF-006', 'V-PERF-007', 'V-PERF-009', 'V-PERF-016'],
    durationSec: 300,
    quality: 'medium',
    seed: 20261206,
    timeOfDay: '11:30',
    weather: 'clear',
    mode: 'walk',
    landmarks: ['walc', 'union', 'arms'],
    population: {
      humanPlayers: 1,
      remoteClients: 0,
      bots: 0,
      civilians: false,
      traffic: false,
      quests: 'none',
      destruction: false,
      vehicles: [],
    },
    route: [
      { t: 0, landmark: 'walc', x: 42, y: 1.7, z: -2, tx: 70, ty: 2, tz: -2, indoor: false },
      { t: 50, landmark: 'walc', x: 70, y: 1.7, z: -2, tx: 88, ty: 2, tz: -2, indoor: true },
      { t: 95, landmark: 'walc', x: 102, y: 1.7, z: 6, tx: 140, ty: 2, tz: 80, indoor: false },
      { t: 135, landmark: 'union', x: 205, y: 1.7, z: 225, tx: 243, ty: 2, tz: 268, indoor: false },
      { t: 175, landmark: 'union', x: 243, y: 1.7, z: 268, tx: 265, ty: 2, tz: 278, indoor: true },
      { t: 210, landmark: 'union', x: 280, y: 1.7, z: 290, tx: 200, ty: 2, tz: 180, indoor: false },
      {
        t: 245,
        landmark: 'arms',
        x: -176,
        y: 1.7,
        z: -398,
        tx: -150,
        ty: 2,
        tz: -425,
        indoor: false,
      },
      {
        t: 275,
        landmark: 'arms',
        x: -150,
        y: 1.7,
        z: -425,
        tx: -120,
        ty: 2,
        tz: -405,
        indoor: true,
      },
      {
        t: 300,
        landmark: 'arms',
        x: -112,
        y: 1.7,
        z: -372,
        tx: -52,
        ty: 4,
        tz: -402,
        indoor: false,
      },
    ],
  },
  {
    id: 'S7',
    name: 'Flight',
    vision: ['V-PERF-006', 'V-PERF-007', 'V-PERF-009', 'V-PERF-017'],
    durationSec: 300,
    quality: 'medium',
    seed: 20261207,
    timeOfDay: '12:30',
    weather: 'clear',
    mode: 'free_roam',
    landmarks: ['airport-terminal', 'slayter', 'mackey', 'belltower', 'union', 'state-street'],
    population: {
      humanPlayers: 1,
      remoteClients: 0,
      bots: 0,
      civilians: true,
      traffic: true,
      quests: 'none',
      destruction: false,
      vehicles: ['plane', 'car'],
      flightAltitudeM: 150,
      roadCorridor: 'State Street',
    },
    route: [
      {
        t: 0,
        landmark: 'airport-terminal',
        x: -1450,
        y: 150,
        z: 1040,
        tx: -721,
        ty: 40,
        tz: -510,
        vehicle: 'plane',
      },
      {
        t: 50,
        landmark: 'slayter',
        x: -721,
        y: 150,
        z: -510,
        tx: -174,
        ty: 30,
        tz: -671,
        vehicle: 'plane',
      },
      {
        t: 100,
        landmark: 'mackey',
        x: -174,
        y: 150,
        z: -671,
        tx: 0,
        ty: 25,
        tz: 1,
        vehicle: 'plane',
      },
      {
        t: 150,
        landmark: 'union',
        x: 320,
        y: 150,
        z: 340,
        tx: 345,
        ty: 10,
        tz: 375,
        vehicle: 'plane',
      },
      {
        t: 160,
        landmark: 'state-street',
        x: 345,
        y: 1.8,
        z: 375,
        tx: 117,
        ty: 1.8,
        tz: 360,
        vehicle: 'car',
      },
      {
        t: 230,
        landmark: 'state-street',
        x: -620,
        y: 1.8,
        z: 380,
        tx: -1350,
        ty: 1.8,
        tz: 415,
        vehicle: 'car',
      },
      {
        t: 300,
        landmark: 'state-street',
        x: -2050,
        y: 1.8,
        z: 450,
        tx: -2200,
        ty: 1.8,
        tz: 450,
        vehicle: 'car',
      },
    ],
  },
  {
    id: 'S8',
    name: 'Night and snow',
    vision: ['V-PERF-006', 'V-PERF-007', 'V-PERF-009', 'V-PERF-015'],
    durationSec: 300,
    quality: 'medium',
    seed: 20261208,
    timeOfDay: '22:00',
    weather: 'heavy_snow',
    mode: 'walk',
    landmarks: [...S1_LANDMARKS],
    population: {
      humanPlayers: 1,
      remoteClients: 0,
      bots: 0,
      civilians: false,
      traffic: false,
      quests: 'none',
      destruction: false,
      vehicles: [],
    },
    route: S1_ROUTE.map((wp) => ({ ...wp })),
  },
];

export const SCENARIOS_BY_ID = new Map(SCENARIOS.map((s) => [s.id, s]));

export function samplePoseAt(scenario, tSec) {
  const route = scenario.route;
  if (!route || route.length === 0) throw new Error(`scenario ${scenario.id} has empty route`);
  if (tSec <= route[0].t) return { ...route[0] };
  const last = route[route.length - 1];
  if (tSec >= last.t) return { ...last };
  for (let i = 0; i < route.length - 1; i++) {
    const a = route[i];
    const b = route[i + 1];
    if (tSec >= a.t && tSec <= b.t) {
      const span = b.t - a.t || 1;
      const alpha = (tSec - a.t) / span;
      const lerp = (u, v) => u + (v - u) * alpha;
      return {
        t: tSec,
        landmark: alpha < 0.5 ? a.landmark : b.landmark,
        x: lerp(a.x, b.x),
        y: lerp(a.y, b.y),
        z: lerp(a.z, b.z),
        tx: lerp(a.tx, b.tx),
        ty: lerp(a.ty, b.ty),
        tz: lerp(a.tz, b.tz),
        indoor: Boolean(alpha < 0.5 ? a.indoor : b.indoor),
        vehicle: (alpha < 0.5 ? a.vehicle : b.vehicle) || null,
      };
    }
  }
  return { ...last };
}

export function validateScenarioDefinitions(scenarios = SCENARIOS) {
  const errors = [];
  const byId = new Map();
  for (const s of scenarios) {
    if (byId.has(s.id)) errors.push(`duplicate scenario id ${s.id}`);
    byId.set(s.id, s);
  }
  for (const id of SCENARIO_IDS) {
    if (!byId.has(id)) errors.push(`missing scenario ${id}`);
  }

  const seenSeeds = new Set();
  for (const s of scenarios) {
    if (typeof s.durationSec !== 'number' || s.durationSec < PERF_BUDGETS.minDurationSec) {
      errors.push(
        `${s.id}: durationSec ${s.durationSec} must be >= ${PERF_BUDGETS.minDurationSec}`,
      );
    }
    if (!Number.isInteger(s.seed)) {
      errors.push(`${s.id}: seed must be an explicit integer`);
    } else if (seenSeeds.has(s.seed)) {
      errors.push(`${s.id}: duplicate seed ${s.seed}`);
    } else {
      seenSeeds.add(s.seed);
    }
    if (!/^\d{2}:\d{2}$/.test(String(s.timeOfDay || ''))) {
      errors.push(`${s.id}: timeOfDay "${s.timeOfDay}" must be HH:MM`);
    }
    if (!s.weather || typeof s.weather !== 'string') {
      errors.push(`${s.id}: weather must be an explicit non-empty string`);
    }
    if (!s.mode || typeof s.mode !== 'string') {
      errors.push(`${s.id}: mode must be an explicit non-empty string`);
    }
    if (!Array.isArray(s.route) || s.route.length < 2) {
      errors.push(`${s.id}: route must have at least 2 waypoints`);
    } else {
      if (s.route[0].t !== 0) errors.push(`${s.id}: route must start at t = 0`);
      if (s.route[s.route.length - 1].t < s.durationSec) {
        errors.push(`${s.id}: route must cover full durationSec (${s.durationSec}s)`);
      }
      for (let i = 0; i < s.route.length; i++) {
        const wp = s.route[i];
        for (const coord of ['x', 'y', 'z', 'tx', 'ty', 'tz']) {
          if (!Number.isFinite(wp[coord])) {
            errors.push(`${s.id}: waypoint ${i} has non-finite ${coord}`);
          }
        }
        if (i > 0 && wp.t <= s.route[i - 1].t) {
          errors.push(`${s.id}: waypoint ${i} time ${wp.t} must strictly increase`);
        }
      }
    }
  }

  // V-PERF-007 specific scenario conditions
  const s1 = byId.get('S1');
  if (s1) {
    if (s1.timeOfDay !== '15:00' || s1.weather !== 'clear') {
      errors.push('S1: must run at 15:00 in clear weather');
    }
    for (const lm of S1_LANDMARKS) {
      if (!s1.landmarks?.includes(lm) || !s1.route?.some((w) => w.landmark === lm)) {
        errors.push(`S1: missing required landmark "${lm}"`);
      }
    }
  }

  const s2 = byId.get('S2');
  if (s2) {
    if (
      s2.mode !== 'tdm' ||
      s2.population?.humanPlayers !== 16 ||
      s2.population?.remoteClients !== 15 ||
      (s2.population?.opponentsInViewSec ?? 0) < 60
    ) {
      errors.push('S2: must be 16 humans (15 net:bench clients) in TDM with 15 in view for >=60s');
    }
  }

  const s3 = byId.get('S3');
  if (s3 && (s3.mode !== 'ffa' || s3.population?.bots !== 128)) {
    errors.push('S3: must be single-player FFA with 128 bots');
  }

  const s4 = byId.get('S4');
  if (
    s4 &&
    (s4.mode !== 'free_roam' ||
      s4.timeOfDay !== '10:50' ||
      s4.weather !== 'rain' ||
      !s4.population?.civilians ||
      !s4.population?.traffic ||
      s4.population?.quests !== 'non_combat')
  ) {
    errors.push(
      'S4: must be Free Roam at 10:50 in rain with civilians, traffic and non-combat quests',
    );
  }

  const s5 = byId.get('S5');
  if (
    s5 &&
    (s5.mode !== 'sandbox' ||
      s5.population?.bots !== 32 ||
      !s5.population?.destruction ||
      !s5.landmarks?.includes('stewart') ||
      !s5.landmarks?.includes('union'))
  ) {
    errors.push('S5: must be Sandbox with 32 bots and destruction around stewart and union');
  }

  const s6 = byId.get('S6');
  if (s6) {
    for (const lm of ['walc', 'union', 'arms']) {
      const hasIn = s6.route?.some((w) => w.landmark === lm && w.indoor === true);
      const hasOut = s6.route?.some((w) => w.landmark === lm && w.indoor === false);
      if (!hasIn || !hasOut) {
        errors.push(`S6: must walk into and out of ${lm} interior`);
      }
    }
  }

  const s7 = byId.get('S7');
  if (s7) {
    const hasPlane150 = s7.route?.some((w) => w.vehicle === 'plane' && w.y === 150);
    const hasCarState = s7.route?.some((w) => w.vehicle === 'car' && w.landmark === 'state-street');
    if (!hasPlane150 || !hasCarState) {
      errors.push('S7: must include plane at 150 m across campus and car down State Street');
    }
  }

  const s8 = byId.get('S8');
  if (s8 && s1) {
    if (s8.timeOfDay !== '22:00' || s8.weather !== 'heavy_snow') {
      errors.push('S8: must run at 22:00 in heavy_snow');
    }
    const route1 = JSON.stringify(s1.route);
    const route8 = JSON.stringify(s8.route);
    if (route1 !== route8) {
      errors.push("S8: route must match S1's route");
    }
  }

  return { ok: errors.length === 0, errors };
}
