/**
 * FolkTown graphics presets, 6-bus audio settings, HUD/crosshair DOM applicators, and versioned
 * `localStorage` persistence with forward migration (`V-UI-011`, `V-UI-016`, `V-UI-017`, `V-UI-018`).
 */

export const CURRENT_SETTINGS_VERSION = 2;
export const SETTINGS_STORAGE_KEY_PREFIX = 'folktown.settings.v';
export const CURRENT_SETTINGS_STORAGE_KEY = `${SETTINGS_STORAGE_KEY_PREFIX}${CURRENT_SETTINGS_VERSION}`;
export const LEGACY_SETTINGS_STORAGE_KEYS = Object.freeze([
  'folktown.settings.v1',
  'folktown.settings',
]);

// ---------------------------------------------------------------------------
// 1. Graphics presets & individual controls (`V-UI-011`)
// ---------------------------------------------------------------------------

export const GRAPHICS_PRESET_NAMES = Object.freeze(['low', 'medium', 'high', 'ultra', 'auto']);
export const SHADOW_QUALITIES = Object.freeze(['off', 'low', 'medium', 'high', 'ultra']);
export const VIEW_DISTANCES = Object.freeze(['near', 'medium', 'far', 'ultra']);
export const REFLECTION_QUALITIES = Object.freeze(['off', 'low', 'high']);
export const FPS_CAPS = Object.freeze([30, 60, 'unlimited']);
export const RENDER_BACKENDS = Object.freeze(['webgl2', 'webgpu']);

export const GRAPHICS_CONTROL_KEYS = Object.freeze([
  'renderScale',
  'shadowQuality',
  'viewDistance',
  'foliageDensity',
  'reflections',
  'postProcessing',
  'fpsCap',
  'fpsCounter',
]);

export const GRAPHICS_PRESETS = Object.freeze({
  low: Object.freeze({
    renderScale: 60,
    shadowQuality: 'off',
    viewDistance: 'near',
    foliageDensity: 25,
    reflections: 'off',
    postProcessing: false,
    fpsCap: 60,
    fpsCounter: false,
  }),
  medium: Object.freeze({
    renderScale: 75,
    shadowQuality: 'medium',
    viewDistance: 'medium',
    foliageDensity: 50,
    reflections: 'low',
    postProcessing: true,
    fpsCap: 60,
    fpsCounter: false,
  }),
  high: Object.freeze({
    renderScale: 90,
    shadowQuality: 'high',
    viewDistance: 'far',
    foliageDensity: 80,
    reflections: 'high',
    postProcessing: true,
    fpsCap: 'unlimited',
    fpsCounter: false,
  }),
  ultra: Object.freeze({
    renderScale: 100,
    shadowQuality: 'ultra',
    viewDistance: 'ultra',
    foliageDensity: 100,
    reflections: 'high',
    postProcessing: true,
    fpsCap: 'unlimited',
    fpsCounter: false,
  }),
});

const TIER_ORDER_HIGH_TO_LOW = ['ultra', 'high', 'medium', 'low'];

function clamp(v, lo, hi) {
  return Math.min(Math.max(v, lo), hi);
}

/**
 * Every setting applies live without a reload except `renderBackend` (`V-UI-011`).
 */
export function requiresReload(settingKey) {
  return settingKey === 'renderBackend' || settingKey === 'graphics.renderBackend';
}

/**
 * Resolves a graphics preset (`low`, `medium`, `high`, `ultra`, or `auto`) into concrete values
 * for every individual graphics control (`V-UI-011`).
 */
export function resolveGraphicsPreset(presetName = 'auto', deviceMetrics = {}) {
  const normalized = typeof presetName === 'string' ? presetName.trim().toLowerCase() : 'auto';

  if (normalized !== 'auto' && Object.hasOwn(GRAPHICS_PRESETS, normalized)) {
    return {
      preset: normalized,
      resolvedTier: normalized,
      ...GRAPHICS_PRESETS[normalized],
    };
  }

  // `auto` picks the highest preset that holds >= 60 fps on the device (`V-UI-011`).
  const targetFps =
    typeof deviceMetrics?.targetFps === 'number' && deviceMetrics.targetFps > 0
      ? deviceMetrics.targetFps
      : 60;
  const measured = deviceMetrics?.presetMedianFps;
  if (measured && typeof measured === 'object') {
    for (const tier of TIER_ORDER_HIGH_TO_LOW) {
      const fps = measured[tier];
      if (typeof fps === 'number' && Number.isFinite(fps) && fps >= targetFps) {
        return {
          preset: 'auto',
          resolvedTier: tier,
          ...GRAPHICS_PRESETS[tier],
        };
      }
    }
    return {
      preset: 'auto',
      resolvedTier: 'low',
      ...GRAPHICS_PRESETS.low,
    };
  }

  // Heuristic fallback when frame-time probe has not run yet
  const renderer = String(deviceMetrics?.renderer ?? '').toLowerCase();
  const isMobile = Boolean(deviceMetrics?.isMobile);
  const memoryGb =
    typeof deviceMetrics?.deviceMemoryGb === 'number' ? deviceMetrics.deviceMemoryGb : 8;
  const cores =
    typeof deviceMetrics?.hardwareConcurrency === 'number' ? deviceMetrics.hardwareConcurrency : 8;

  let tier = 'medium';
  if (isMobile || memoryGb <= 4 || cores <= 4 || /intel.*uhd|mali|adreno\s*[0-5]/i.test(renderer)) {
    tier = 'low';
  } else if (
    /rtx\s*(30[789]0|40|50)|rx\s*7[89]00|apple\s*m[34]\s*(pro|max|ultra)/i.test(renderer)
  ) {
    tier = 'ultra';
  } else if (
    /rtx|radeon\s*rx|apple\s*m[234]\s*pro|apple\s*m[234]\b/i.test(renderer) &&
    memoryGb >= 16
  ) {
    tier = 'high';
  } else {
    // M1 baseline & mainstream laptops default to `medium` (>= 60 fps median on Memorial Mall).
    tier = 'medium';
  }

  return {
    preset: 'auto',
    resolvedTier: tier,
    ...GRAPHICS_PRESETS[tier],
  };
}

/**
 * Validates that a graphics control object has valid concrete values for every `V-UI-011` control.
 */
export function isValidGraphicsControlValues(controls) {
  if (!controls || typeof controls !== 'object') return false;
  if (
    typeof controls.renderScale !== 'number' ||
    !Number.isFinite(controls.renderScale) ||
    controls.renderScale < 50 ||
    controls.renderScale > 100
  ) {
    return false;
  }
  if (!SHADOW_QUALITIES.includes(controls.shadowQuality)) return false;
  if (!VIEW_DISTANCES.includes(controls.viewDistance)) return false;
  if (
    typeof controls.foliageDensity !== 'number' ||
    !Number.isFinite(controls.foliageDensity) ||
    controls.foliageDensity < 25 ||
    controls.foliageDensity > 100
  ) {
    return false;
  }
  if (!REFLECTION_QUALITIES.includes(controls.reflections)) return false;
  if (typeof controls.postProcessing !== 'boolean') return false;
  if (!FPS_CAPS.includes(controls.fpsCap)) return false;
  if (typeof controls.fpsCounter !== 'boolean') return false;
  return true;
}

export function sanitizeGraphicsSettings(raw = {}, fallback = DEFAULT_GRAPHICS_SETTINGS) {
  const preset =
    typeof raw.preset === 'string' && GRAPHICS_PRESET_NAMES.includes(raw.preset.toLowerCase())
      ? raw.preset.toLowerCase()
      : fallback.preset;

  const rawScale = raw.renderScale ?? raw.resolutionScale;
  const renderScale =
    typeof rawScale === 'number' && Number.isFinite(rawScale)
      ? Math.round(clamp(rawScale, 50, 100))
      : fallback.renderScale;

  const rawShadow = raw.shadowQuality ?? raw.shadows;
  const shadowQuality = SHADOW_QUALITIES.includes(rawShadow) ? rawShadow : fallback.shadowQuality;

  const viewDistance = VIEW_DISTANCES.includes(raw.viewDistance)
    ? raw.viewDistance
    : fallback.viewDistance;

  const foliageDensity =
    typeof raw.foliageDensity === 'number' && Number.isFinite(raw.foliageDensity)
      ? Math.round(clamp(raw.foliageDensity, 25, 100))
      : fallback.foliageDensity;

  const reflections = REFLECTION_QUALITIES.includes(raw.reflections)
    ? raw.reflections
    : fallback.reflections;

  const rawPost = raw.postProcessing ?? raw.bloom;
  const postProcessing = typeof rawPost === 'boolean' ? rawPost : fallback.postProcessing;

  const fpsCap = FPS_CAPS.includes(raw.fpsCap) ? raw.fpsCap : fallback.fpsCap;
  const fpsCounter = typeof raw.fpsCounter === 'boolean' ? raw.fpsCounter : fallback.fpsCounter;
  const renderBackend = RENDER_BACKENDS.includes(raw.renderBackend)
    ? raw.renderBackend
    : fallback.renderBackend;

  return {
    preset,
    renderScale,
    shadowQuality,
    viewDistance,
    foliageDensity,
    reflections,
    postProcessing,
    fpsCap,
    fpsCounter,
    renderBackend,
  };
}

/**
 * Expands a chosen preset (`low`, `medium`, `high`, `ultra`, `auto`) onto a graphics settings
 * object while preserving `fpsCounter` and `renderBackend`.
 */
export function applyGraphicsPreset(
  currentGraphics = DEFAULT_GRAPHICS_SETTINGS,
  presetName = 'auto',
  deviceMetrics = {},
) {
  const resolved = resolveGraphicsPreset(presetName, deviceMetrics);
  return {
    ...sanitizeGraphicsSettings(currentGraphics),
    preset: resolved.preset,
    renderScale: resolved.renderScale,
    shadowQuality: resolved.shadowQuality,
    viewDistance: resolved.viewDistance,
    foliageDensity: resolved.foliageDensity,
    reflections: resolved.reflections,
    postProcessing: resolved.postProcessing,
    fpsCap: resolved.fpsCap,
  };
}

/**
 * Applies graphics settings live to renderer hooks without reloading the page (unless
 * `renderBackend` changed).
 */
export function applyGraphicsSettings(graphicsSettings, runtime = {}, previousBackend) {
  const sanitized = sanitizeGraphicsSettings(graphicsSettings);
  if (typeof runtime.setRenderScale === 'function') {
    runtime.setRenderScale(sanitized.renderScale / 100);
  }
  if (typeof runtime.setShadowQuality === 'function') {
    runtime.setShadowQuality(sanitized.shadowQuality);
  }
  if (typeof runtime.setViewDistance === 'function') {
    runtime.setViewDistance(sanitized.viewDistance);
  }
  if (typeof runtime.setFoliageDensity === 'function') {
    runtime.setFoliageDensity(sanitized.foliageDensity / 100);
  }
  if (typeof runtime.setReflections === 'function') {
    runtime.setReflections(sanitized.reflections);
  }
  if (typeof runtime.setPostProcessing === 'function') {
    runtime.setPostProcessing(sanitized.postProcessing);
  }
  if (typeof runtime.setFpsCap === 'function') {
    runtime.setFpsCap(sanitized.fpsCap);
  }
  if (typeof runtime.setFpsCounter === 'function') {
    runtime.setFpsCounter(sanitized.fpsCounter);
  }

  const reloadRequired =
    previousBackend !== undefined && previousBackend !== sanitized.renderBackend;
  return { applied: sanitized, reloadRequired };
}

// ---------------------------------------------------------------------------
// 2. Audio settings, Mono summing & Night dynamic-range compression (`V-UI-016`)
// ---------------------------------------------------------------------------

/**
 * The 6 canonical audio sliders (`V-UI-016`). `voice` controls NPC speech & radio (`voice_radio`);
 * FolkTown has no voice chat (`V-NET-057`).
 */
export const AUDIO_BUS_NAMES = Object.freeze([
  'master',
  'effects',
  'music',
  'ambience',
  'voice',
  'interface',
]);

export const DYNAMIC_RANGE_MODES = Object.freeze(['full', 'night']);

export const DYNAMIC_RANGE_PROFILES = Object.freeze({
  full: Object.freeze({
    mode: 'full',
    thresholdDb: -6,
    kneeDb: 6,
    ratio: 3,
    attackSec: 0.003,
    releaseSec: 0.15,
    ceilingDb: -1,
  }),
  night: Object.freeze({
    mode: 'night',
    thresholdDb: -22,
    kneeDb: 8,
    ratio: 10,
    attackSec: 0.001,
    releaseSec: 0.18,
    ceilingDb: -9,
  }),
});

export function sliderToLinearGain(sliderValue) {
  if (typeof sliderValue !== 'number' || !Number.isFinite(sliderValue)) return 0;
  return clamp(sliderValue, 0, 100) / 100;
}

/**
 * Equal-power/equal-amplitude mono summing (`V-UI-016`): when `mono === true`, sums left and right
 * equally (`L' = R' = 0.5 * (L + R)`).
 */
export function mixStereoSample(left, right, mono = false) {
  if (!mono) return [left, right];
  const summed = 0.5 * (left + right);
  return [summed, summed];
}

export function downmixStereoBuffers(leftChannel, rightChannel, mono = false) {
  const len = Math.min(leftChannel.length, rightChannel.length);
  const outL = new Float32Array(len);
  const outR = new Float32Array(len);
  if (!mono) {
    outL.set(leftChannel.subarray(0, len));
    outR.set(rightChannel.subarray(0, len));
    return { left: outL, right: outR };
  }
  for (let i = 0; i < len; i++) {
    const m = 0.5 * ((leftChannel[i] ?? 0) + (rightChannel[i] ?? 0));
    outL[i] = m;
    outR[i] = m;
  }
  return { left: outL, right: outR };
}

/**
 * Applies dynamic-range compression (`'full'` vs `'night'`) to a mono/transient waveform buffer.
 * `'night'` compresses loud gunfire and explosion peaks (`>= -6 dBFS`) by at least `6 dB`
 * relative to `'full'` (`V-UI-016`).
 */
export function compressAudioTransient(samples, dynamicRange = 'full', sampleRate = 48_000) {
  const profile =
    DYNAMIC_RANGE_PROFILES[dynamicRange === 'night' ? 'night' : 'full'] ??
    DYNAMIC_RANGE_PROFILES.full;
  const out = new Float32Array(samples.length);
  const attackCoeff = Math.exp(-1 / Math.max(1, profile.attackSec * sampleRate));
  const releaseCoeff = Math.exp(-1 / Math.max(1, profile.releaseSec * sampleRate));
  const ceilingLinear = 10 ** (profile.ceilingDb / 20);

  let env = 0;
  for (let i = 0; i < samples.length; i++) {
    const x = samples[i] ?? 0;
    const absX = Math.abs(x);
    if (absX > env) {
      env = attackCoeff * env + (1 - attackCoeff) * absX;
    } else {
      env = releaseCoeff * env + (1 - releaseCoeff) * absX;
    }

    let gain = 1;
    if (env > 1e-6) {
      const envDb = 20 * Math.log10(env);
      if (envDb > profile.thresholdDb) {
        const overDb = envDb - profile.thresholdDb;
        const compressedDb = profile.thresholdDb + overDb / profile.ratio;
        const gainReductionDb = compressedDb - envDb;
        gain = 10 ** (gainReductionDb / 20);
      }
    }

    const y = x * gain;
    out[i] = clamp(y, -ceilingLinear, ceilingLinear);
  }
  return out;
}

export function sanitizeAudioSettings(raw = {}, fallback = DEFAULT_AUDIO_SETTINGS) {
  const parseSlider = (val, fb) =>
    typeof val === 'number' && Number.isFinite(val) ? Math.round(clamp(val, 0, 100)) : fb;

  return {
    master: parseSlider(raw.master, fallback.master),
    effects: parseSlider(raw.effects ?? raw.sfx, fallback.effects),
    music: parseSlider(raw.music, fallback.music),
    ambience: parseSlider(raw.ambience, fallback.ambience),
    voice: parseSlider(raw.voice ?? raw.voiceRadio ?? raw.voice_radio, fallback.voice),
    interface: parseSlider(raw.interface ?? raw.ui, fallback.interface),
    mono: typeof raw.mono === 'boolean' ? raw.mono : fallback.mono,
    muteWhenHidden:
      typeof raw.muteWhenHidden === 'boolean' ? raw.muteWhenHidden : fallback.muteWhenHidden,
    dynamicRange: DYNAMIC_RANGE_MODES.includes(raw.dynamicRange)
      ? raw.dynamicRange
      : fallback.dynamicRange,
  };
}

function setNodeGain(target, linearGain) {
  if (!target || typeof target !== 'object') return;
  if (target.gain && typeof target.gain === 'object' && 'value' in target.gain) {
    target.gain.value = linearGain;
  } else {
    target.gain = linearGain;
  }
}

function setAudioParamOrField(node, key, value) {
  if (!node || typeof node !== 'object') return;
  const param = node[key];
  if (param && typeof param === 'object' && 'value' in param) {
    param.value = value;
  } else {
    node[key] = value;
  }
}

/**
 * Applies `V-UI-016` audio settings to a bus target map without cross-contaminating buses.
 * Accepts partial or full `audioSettings`; only provided slider keys update their matching bus
 * when `busTargets` already holds live gains, or all 6 buses when a full settings object is passed.
 */
export function applyAudioSettings(audioSettings = {}, busTargets = {}) {
  const busAliasMap = {
    master: ['master'],
    effects: ['effects'],
    music: ['music'],
    ambience: ['ambience'],
    voice: ['voice', 'voice_radio'],
    interface: ['interface'],
  };

  for (const bus of AUDIO_BUS_NAMES) {
    if (audioSettings[bus] === undefined) continue;
    const gain = sliderToLinearGain(audioSettings[bus]);
    for (const key of busAliasMap[bus]) {
      if (busTargets[key]) {
        setNodeGain(busTargets[key], gain);
      }
    }
  }

  if (audioSettings.mono !== undefined) {
    const mono = Boolean(audioSettings.mono);
    busTargets.mono = mono;
    if (busTargets.output && typeof busTargets.output === 'object') {
      busTargets.output.channelCount = mono ? 1 : 2;
      busTargets.output.channelCountMode = mono ? 'explicit' : 'max';
    }
  }

  if (audioSettings.muteWhenHidden !== undefined) {
    busTargets.muteWhenHidden = Boolean(audioSettings.muteWhenHidden);
  }

  if (audioSettings.dynamicRange !== undefined) {
    const mode = audioSettings.dynamicRange === 'night' ? 'night' : 'full';
    const profile = DYNAMIC_RANGE_PROFILES[mode];
    busTargets.dynamicRange = mode;
    if (busTargets.compressor && typeof busTargets.compressor === 'object') {
      setAudioParamOrField(busTargets.compressor, 'threshold', profile.thresholdDb);
      setAudioParamOrField(busTargets.compressor, 'knee', profile.kneeDb);
      setAudioParamOrField(busTargets.compressor, 'ratio', profile.ratio);
      setAudioParamOrField(busTargets.compressor, 'attack', profile.attackSec);
      setAudioParamOrField(busTargets.compressor, 'release', profile.releaseSec);
      busTargets.compressor.ceilingDb = profile.ceilingDb;
    }
  }

  return busTargets;
}

// ---------------------------------------------------------------------------
// 3. HUD & crosshair settings + DOM applicator (`V-UI-017`)
// ---------------------------------------------------------------------------

export const CROSSHAIR_STYLES = Object.freeze(['dot', 'cross', 'circle']);

/**
 * 6 named crosshair colour choices including colour-blind-safe options (`cyan` for
 * protanopia/deuteranopia, `magenta` for tritanopia, `white`, `gold`, `lime`, `amber`).
 */
export const CROSSHAIR_COLORS = Object.freeze({
  white: Object.freeze({ name: 'white', label: 'White', hex: '#ffffff', cbSafe: true }),
  gold: Object.freeze({ name: 'gold', label: 'Old Gold', hex: '#cfb991', cbSafe: true }),
  cyan: Object.freeze({
    name: 'cyan',
    label: 'Cyan (Red-Green Safe)',
    hex: '#00e5ff',
    cbSafe: true,
  }),
  magenta: Object.freeze({
    name: 'magenta',
    label: 'Magenta (Blue-Yellow Safe)',
    hex: '#ff4081',
    cbSafe: true,
  }),
  lime: Object.freeze({ name: 'lime', label: 'High-Vis Lime', hex: '#76ff03', cbSafe: true }),
  amber: Object.freeze({ name: 'amber', label: 'Amber', hex: '#ffb300', cbSafe: true }),
});

export const CROSSHAIR_COLOR_NAMES = Object.freeze(Object.keys(CROSSHAIR_COLORS));
export const MINIMAP_MODES = Object.freeze(['rotating', 'north-up']);

export function sanitizeHudSettings(raw = {}, fallback = DEFAULT_HUD_SETTINGS) {
  const crosshairStyle = CROSSHAIR_STYLES.includes(raw.crosshairStyle)
    ? raw.crosshairStyle
    : fallback.crosshairStyle;

  const rawSize = raw.crosshairSizePx ?? raw.crosshairSize;
  const crosshairSizePx =
    typeof rawSize === 'number' && Number.isFinite(rawSize)
      ? Math.round(clamp(rawSize, 2, 14))
      : fallback.crosshairSizePx;

  const crosshairOpacity =
    typeof raw.crosshairOpacity === 'number' && Number.isFinite(raw.crosshairOpacity)
      ? Math.round(clamp(raw.crosshairOpacity, 20, 100))
      : fallback.crosshairOpacity;

  const crosshairColor = CROSSHAIR_COLOR_NAMES.includes(raw.crosshairColor)
    ? raw.crosshairColor
    : fallback.crosshairColor;

  const hudScale =
    typeof raw.hudScale === 'number' && Number.isFinite(raw.hudScale)
      ? Math.round(clamp(raw.hudScale, 75, 150))
      : fallback.hudScale;

  const minimapMode = MINIMAP_MODES.includes(raw.minimapMode)
    ? raw.minimapMode
    : fallback.minimapMode;

  return {
    crosshairStyle,
    crosshairSizePx,
    crosshairOpacity,
    crosshairColor,
    hudScale,
    minimapMode,
    nameplates: typeof raw.nameplates === 'boolean' ? raw.nameplates : fallback.nameplates,
    killFeed: typeof raw.killFeed === 'boolean' ? raw.killFeed : fallback.killFeed,
    hints: typeof raw.hints === 'boolean' ? raw.hints : fallback.hints,
  };
}

/**
 * Lightweight, standards-shaped DOM element factory used when running in headless Node Vitest
 * without a browser `document`. When a real `Document` is passed to `createHudSettingsDom(doc)`,
 * real DOM nodes are created instead.
 */
export function createMinimalDomDocument() {
  function makeElement(tagName) {
    const attrs = new Map();
    const props = new Map();
    const children = [];
    const style = {
      display: '',
      width: '',
      height: '',
      opacity: '',
      color: '',
      borderRadius: '',
      transform: '',
      setProperty(name, value) {
        props.set(name, String(value));
      },
      getPropertyValue(name) {
        return props.get(name) ?? '';
      },
    };
    const dataset = {};

    const el = {
      tagName: String(tagName).toUpperCase(),
      className: '',
      hidden: false,
      style,
      dataset,
      children,
      setAttribute(name, value) {
        const str = String(value);
        attrs.set(name, str);
        if (name.startsWith('data-')) {
          const camel = name.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
          dataset[camel] = str;
        }
      },
      getAttribute(name) {
        return attrs.get(name) ?? null;
      },
      append(...nodes) {
        for (const n of nodes) children.push(n);
      },
      appendChild(node) {
        children.push(node);
        return node;
      },
      querySelector(selector) {
        for (const child of children) {
          if (matchesSelector(child, selector)) return child;
          const nested = child.querySelector?.(selector);
          if (nested) return nested;
        }
        return null;
      },
    };
    return el;
  }

  function matchesSelector(el, selector) {
    if (selector.startsWith('[') && selector.endsWith(']')) {
      const attrName = selector.slice(1, -1);
      return el.getAttribute(attrName) !== null;
    }
    if (selector.startsWith('.')) {
      const cls = selector.slice(1);
      return String(el.className).split(/\s+/).includes(cls);
    }
    return el.tagName.toLowerCase() === selector.toLowerCase();
  }

  return {
    createElement: makeElement,
    getComputedStyle(el) {
      return {
        display: el.hidden || el.style.display === 'none' ? 'none' : el.style.display || 'block',
        width: el.style.width,
        height: el.style.height,
        opacity: el.style.opacity,
        color: el.style.color,
        borderRadius: el.style.borderRadius,
        transform: el.style.transform,
        getPropertyValue(name) {
          return el.style.getPropertyValue(name);
        },
      };
    },
  };
}

/**
 * Builds a structured HUD element tree ready for `applyHudSettingsToDom` (`V-UI-017`).
 */
export function createHudSettingsDom(
  doc = typeof document !== 'undefined' ? document : createMinimalDomDocument(),
) {
  const root = doc.createElement('div');
  root.className = 'ft-hud-root';
  root.setAttribute('data-hud-root', '');

  const crosshair = doc.createElement('div');
  crosshair.className = 'hud-crosshair';
  crosshair.setAttribute('data-hud-crosshair', '');

  const minimap = doc.createElement('div');
  minimap.className = 'hud-minimap';
  minimap.setAttribute('data-hud-minimap', '');

  const nameplates = doc.createElement('div');
  nameplates.className = 'hud-nameplates';
  nameplates.setAttribute('data-hud-nameplates', '');

  const killFeed = doc.createElement('div');
  killFeed.className = 'hud-killfeed';
  killFeed.setAttribute('data-hud-killfeed', '');

  const hints = doc.createElement('div');
  hints.className = 'hud-hints';
  hints.setAttribute('data-hud-hints', '');

  root.append(crosshair, minimap, nameplates, killFeed, hints);
  return { root, crosshair, minimap, nameplates, killFeed, hints, doc };
}

function setToggleVisibility(el, visible) {
  if (!el) return;
  el.hidden = !visible;
  el.style.display = visible ? '' : 'none';
  el.setAttribute('aria-hidden', String(!visible));
}

/**
 * Applies `V-UI-017` HUD and crosshair settings to a HUD root element (or `{ root }` bundle).
 */
export function applyHudSettingsToDom(hudSettings, hudTarget) {
  const sanitized = sanitizeHudSettings(hudSettings);
  const root = hudTarget?.root ?? hudTarget;
  if (!root) return sanitized;

  const crosshair =
    hudTarget?.crosshair ??
    root.querySelector?.('[data-hud-crosshair]') ??
    root.querySelector?.('.hud-crosshair');
  const minimap =
    hudTarget?.minimap ??
    root.querySelector?.('[data-hud-minimap]') ??
    root.querySelector?.('.hud-minimap');
  const nameplates =
    hudTarget?.nameplates ??
    root.querySelector?.('[data-hud-nameplates]') ??
    root.querySelector?.('.hud-nameplates');
  const killFeed =
    hudTarget?.killFeed ??
    root.querySelector?.('[data-hud-killfeed]') ??
    root.querySelector?.('.hud-killfeed');
  const hints =
    hudTarget?.hints ??
    root.querySelector?.('[data-hud-hints]') ??
    root.querySelector?.('.hud-hints');

  const scaleFactor = (sanitized.hudScale / 100).toFixed(2);
  const opacityFraction = (sanitized.crosshairOpacity / 100).toFixed(2);
  const colorEntry = CROSSHAIR_COLORS[sanitized.crosshairColor] ?? CROSSHAIR_COLORS.white;

  root.setAttribute('data-hud-scale', String(sanitized.hudScale));
  root.style.transform = `scale(${scaleFactor})`;
  root.style.setProperty?.('--ft-hud-scale', scaleFactor);
  root.style.setProperty?.('--ft-xhair-size', `${sanitized.crosshairSizePx}px`);
  root.style.setProperty?.('--ft-xhair-opacity', opacityFraction);
  root.style.setProperty?.('--ft-xhair-color', colorEntry.hex);

  if (crosshair) {
    crosshair.setAttribute('data-crosshair-style', sanitized.crosshairStyle);
    crosshair.setAttribute('data-crosshair-color', colorEntry.name);
    crosshair.style.width = `${sanitized.crosshairSizePx}px`;
    crosshair.style.height = `${sanitized.crosshairSizePx}px`;
    crosshair.style.opacity = opacityFraction;
    crosshair.style.color = colorEntry.hex;
    crosshair.style.borderRadius =
      sanitized.crosshairStyle === 'circle' || sanitized.crosshairStyle === 'dot' ? '50%' : '0px';
  }

  if (minimap) {
    minimap.setAttribute('data-minimap-mode', sanitized.minimapMode);
    if (sanitized.minimapMode === 'north-up') {
      minimap.style.transform = 'rotate(0deg)';
    }
  }

  setToggleVisibility(nameplates, sanitized.nameplates);
  setToggleVisibility(killFeed, sanitized.killFeed);
  setToggleVisibility(hints, sanitized.hints);

  return sanitized;
}

// ---------------------------------------------------------------------------
// 4. Canonical defaults, versioned persistence, forward migration & reset (`V-UI-018`)
// ---------------------------------------------------------------------------

export const DEFAULT_GRAPHICS_SETTINGS = Object.freeze({
  preset: 'auto',
  ...GRAPHICS_PRESETS.medium,
  renderBackend: 'webgl2',
});

export const DEFAULT_AUDIO_SETTINGS = Object.freeze({
  master: 80,
  effects: 85,
  music: 60,
  ambience: 70,
  voice: 85,
  interface: 75,
  mono: false,
  muteWhenHidden: true,
  dynamicRange: 'full',
});

export const DEFAULT_HUD_SETTINGS = Object.freeze({
  crosshairStyle: 'cross',
  crosshairSizePx: 6,
  crosshairOpacity: 90,
  crosshairColor: 'white',
  hudScale: 100,
  minimapMode: 'rotating',
  nameplates: true,
  killFeed: true,
  hints: true,
});

export const DEFAULT_SETTINGS = Object.freeze({
  version: CURRENT_SETTINGS_VERSION,
  graphics: DEFAULT_GRAPHICS_SETTINGS,
  audio: DEFAULT_AUDIO_SETTINGS,
  hud: DEFAULT_HUD_SETTINGS,
});

export function cloneDefaultSettings() {
  return {
    version: CURRENT_SETTINGS_VERSION,
    graphics: { ...DEFAULT_GRAPHICS_SETTINGS },
    audio: { ...DEFAULT_AUDIO_SETTINGS },
    hud: { ...DEFAULT_HUD_SETTINGS },
  };
}

/**
 * Migrates a raw settings payload from `rawVersion` (`0` / `1` / `2`) forward to
 * `CURRENT_SETTINGS_VERSION` (`2`), preserving every valid user preference and filling any newly
 * added keys from `DEFAULT_SETTINGS` (`V-UI-018`).
 */
export function migrateSettings(rawVersion, rawPayload) {
  if (!rawPayload || typeof rawPayload !== 'object') {
    return cloneDefaultSettings();
  }

  const versionNum = typeof rawVersion === 'number' && Number.isFinite(rawVersion) ? rawVersion : 0;
  const allowFlatLegacy = versionNum < CURRENT_SETTINGS_VERSION;

  // Support flat legacy `v0`/`v1` keys as well as nested `{ graphics, audio, hud }` structures.
  const rawGraphics =
    rawPayload.graphics && typeof rawPayload.graphics === 'object'
      ? rawPayload.graphics
      : allowFlatLegacy
        ? rawPayload
        : {};
  const rawAudio =
    rawPayload.audio && typeof rawPayload.audio === 'object'
      ? rawPayload.audio
      : allowFlatLegacy
        ? rawPayload
        : {};
  const rawHud =
    rawPayload.hud && typeof rawPayload.hud === 'object'
      ? rawPayload.hud
      : allowFlatLegacy
        ? rawPayload
        : {};

  return {
    version: CURRENT_SETTINGS_VERSION,
    graphics: sanitizeGraphicsSettings(rawGraphics, DEFAULT_GRAPHICS_SETTINGS),
    audio: sanitizeAudioSettings(rawAudio, DEFAULT_AUDIO_SETTINGS),
    hud: sanitizeHudSettings(rawHud, DEFAULT_HUD_SETTINGS),
  };
}

function resolveDefaultStorage() {
  try {
    if (typeof globalThis.localStorage !== 'undefined' && globalThis.localStorage !== null) {
      return globalThis.localStorage;
    }
  } catch {
    // Ignore storage access errors in restricted contexts.
  }
  return null;
}

/**
 * Saves validated settings to `folktown.settings.v2` (`V-UI-018`).
 */
export function saveSettings(storage = resolveDefaultStorage(), settings = DEFAULT_SETTINGS) {
  const normalized = migrateSettings(CURRENT_SETTINGS_VERSION, settings);
  if (storage && typeof storage.setItem === 'function') {
    try {
      storage.setItem(CURRENT_SETTINGS_STORAGE_KEY, JSON.stringify(normalized));
    } catch {
      // Ignore storage quota errors.
    }
  }
  return normalized;
}

/**
 * Loads settings from `folktown.settings.v2`, or migrates forward intact from `folktown.settings.v1`
 * (or legacy unversioned `folktown.settings`) when `v2` is absent (`V-UI-018`).
 */
export function loadSettings(storage = resolveDefaultStorage()) {
  if (!storage || typeof storage.getItem !== 'function') {
    return cloneDefaultSettings();
  }

  try {
    const currentRaw = storage.getItem(CURRENT_SETTINGS_STORAGE_KEY);
    if (typeof currentRaw === 'string' && currentRaw.length > 0) {
      const parsed = JSON.parse(currentRaw);
      return migrateSettings(CURRENT_SETTINGS_VERSION, parsed);
    }
  } catch {
    // Corrupted current blob falls through to legacy check / defaults.
  }

  // Forward-migrate from older `folktown.settings.v1` or unversioned `folktown.settings`
  for (const legacyKey of LEGACY_SETTINGS_STORAGE_KEYS) {
    try {
      const legacyRaw = storage.getItem(legacyKey);
      if (typeof legacyRaw === 'string' && legacyRaw.length > 0) {
        const parsed = JSON.parse(legacyRaw);
        const inferredVersion =
          typeof parsed?.version === 'number' ? parsed.version : legacyKey.endsWith('.v1') ? 1 : 0;
        const migrated = migrateSettings(inferredVersion, parsed);
        saveSettings(storage, migrated);
        return migrated;
      }
    } catch {
      // Try next legacy key or defaults.
    }
  }

  const fresh = cloneDefaultSettings();
  saveSettings(storage, fresh);
  return fresh;
}

/**
 * Restores `DEFAULT_SETTINGS` only after explicit confirmation (`{ confirmed: true }`, `V-UI-018`).
 */
export function resetAllSettings(storage = resolveDefaultStorage(), { confirmed = false } = {}) {
  if (confirmed !== true) {
    return {
      reset: false,
      settings: loadSettings(storage),
    };
  }

  const defaults = cloneDefaultSettings();
  saveSettings(storage, defaults);
  return {
    reset: true,
    settings: defaults,
  };
}
