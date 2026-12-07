import { DataTexture as li, RGBAFormat as $0, UnsignedByteType as wi, RepeatWrapping as qs, LinearFilter as x0, NoColorSpace as ci, Vector3 as K, ShaderMaterial as vn, BackSide as ts, BoxGeometry as R0, Mesh as ht, PMREMGenerator as Pa, Scene as mr, Matrix4 as Je, ShaderChunk as Yt, BufferGeometry as pt, BufferAttribute as nt, OrthographicCamera as Mr, NoBlending as qo, HalfFloatType as ro, NearestFilter as Dn, WebGLRenderTarget as Zn, FloatType as us, RedFormat as Jc, ZeroFactor as up, AlwaysDepth as Xc, Vector2 as We, DepthTexture as Xr, UnsignedIntType as oo, DataUtils as Ic, WebGLRenderer as Qp, SRGBColorSpace as In, NoToneMapping as Cs, PCFShadowMap as Bf, PerspectiveCamera as zn, DirectionalLight as Il, PointLight as Aa, ACESFilmicToneMapping as Of, Color as Qe, WebGLCubeRenderTarget as Lc, CubeCamera as Dc, MeshStandardMaterial as L0, PCFSoftShadowMap as lp, Group as At, SphereGeometry as Gi, Vector4 as V4h } from 'three';
import { ar } from './ns.js';
import { Z0, T0, zi, Ia, Ro, jr, ns, Ei, ot, detectDefaultQuality } from './common.js';
import { __late as __late_common } from './common.js';
export { detectDefaultQuality };

export const QUALITY_PIXEL_CAPS = Object.freeze({
  low: 1_000_000,
  medium: 1_500_000,
  high: 2_300_000,
  ultra: 3_700_000,
});
export const DYNAMIC_SCALE_MIN = 0.6;
export const DYNAMIC_SCALE_MAX = 1.0;
export const QUALITY_STEP_DOWN = Object.freeze({
  ultra: 'high',
  high: 'medium',
  medium: 'low',
});

export function clampRenderScale(scale) {
  if (!Number.isFinite(scale)) return DYNAMIC_SCALE_MAX;
  return Math.min(DYNAMIC_SCALE_MAX, Math.max(DYNAMIC_SCALE_MIN, scale));
}

export function computeRenderBufferSize(
  cssWidth,
  cssHeight,
  dpr = 1,
  tierName = 'medium',
  dynScale = 1,
  tierScale,
) {
  const wCss = Math.max(2, Number.isFinite(cssWidth) ? cssWidth : 2);
  const hCss = Math.max(2, Number.isFinite(cssHeight) ? cssHeight : 2);
  const clampedDpr = Math.min(Math.max(Number.isFinite(dpr) && dpr > 0 ? dpr : 1, 0.5), 2);
  const clampedDynScale = clampRenderScale(dynScale);
  const baseScale =
    Number.isFinite(tierScale) && tierScale > 0
      ? tierScale
      : (jr[tierName] && jr[tierName].scale) || 1;
  let effectiveScale = baseScale * clampedDynScale;
  const cap = QUALITY_PIXEL_CAPS[tierName] ?? QUALITY_PIXEL_CAPS.high;
  const rawPixels = wCss * clampedDpr * effectiveScale * (hCss * clampedDpr * effectiveScale);
  if (rawPixels > cap) {
    effectiveScale *= Math.sqrt(cap / rawPixels);
  }
  let width = Math.max(16, Math.floor(wCss * clampedDpr * effectiveScale));
  let height = Math.max(16, Math.floor(hCss * clampedDpr * effectiveScale));
  while (width * height > cap && (width > 16 || height > 16)) {
    if (width >= height && width > 16) width--;
    else if (height > 16) height--;
    else break;
  }
  return {
    width,
    height,
    pixels: width * height,
    cap,
    clampedDynScale,
    effectiveScale,
  };
}

export function stepAutoQuality(state, avgFrameMs, tierName) {
  let nextScale = clampRenderScale(state.scale);
  if (avgFrameMs > 21.5 && nextScale > DYNAMIC_SCALE_MIN) {
    nextScale =
      avgFrameMs > 45
        ? DYNAMIC_SCALE_MIN
        : Math.max(DYNAMIC_SCALE_MIN, nextScale - (avgFrameMs > 30 ? 0.2 : 0.1));
    state.upDelay = Math.min(60, (state.upDelay || 4) * 2);
    state.upWait = state.upDelay;
  } else if (avgFrameMs < 17.4 && nextScale < DYNAMIC_SCALE_MAX && (state.upWait || 0) <= 0) {
    nextScale = Math.min(DYNAMIC_SCALE_MAX, nextScale + 0.1);
    state.upWait = 2;
  } else if (avgFrameMs < 17.4 && nextScale >= DYNAMIC_SCALE_MAX) {
    state.upDelay = 4;
  }
  nextScale = clampRenderScale(Math.round(nextScale * 10) / 10);

  if (nextScale <= DYNAMIC_SCALE_MIN && avgFrameMs > 26) {
    state.floorHits = (state.floorHits || 0) + 1;
    const nextTier = QUALITY_STEP_DOWN[tierName] || null;
    if (state.floorHits >= 2 && nextTier && jr[nextTier]) {
      state.floorHits = 0;
      state.scale = clampRenderScale(0.8);
      state.settle = 2;
      state.upDelay = 4;
      return { scaleChanged: true, droppedTo: nextTier, scale: state.scale };
    }
  } else {
    state.floorHits = 0;
  }

  const scaleChanged = nextScale !== state.scale;
  if (scaleChanged) {
    state.scale = nextScale;
    state.settle = 1;
  }
  return { scaleChanged, droppedTo: null, scale: state.scale };
}

export function needsShaderRecompile(prevQuality, nextQuality) {
  if (!prevQuality || !nextQuality) return false;
  return (
    (prevQuality.msaa | 0) !== (nextQuality.msaa | 0) ||
    (prevQuality.shadow | 0) !== (nextQuality.shadow | 0) ||
    !!prevQuality.ao !== !!nextQuality.ao ||
    (prevQuality.volSteps | 0) !== (nextQuality.volSteps | 0)
  );
}

export function createQualityGate({ getQuality, isPlaying, applyNow, onDeferred, events }) {
  let pending = null;
  const flush = () => {
    if (!pending) return false;
    const q = pending;
    pending = null;
    applyNow(q);
    return true;
  };
  if (events && typeof events.on === 'function') {
    for (const evName of ['player:respawn', 'player:dead', 'menu:open', 'match:start', 'match:end']) {
      events.on(evName, flush);
    }
    events.on('game:state', (ev) => {
      if (ev && ev.state && ev.state !== 'playing') flush();
    });
  }
  return {
    setQuality(nextQuality, opts = {}) {
      if (!nextQuality) return { applied: false, deferred: false, pending };
      const next = { ...nextQuality };
      const cur = getQuality ? getQuality() : null;
      if (!opts.immediate && isPlaying && isPlaying() && needsShaderRecompile(cur, next)) {
        pending = next;
        if (onDeferred) onDeferred(pending);
        events?.emit?.('quality:deferred', { name: next.name, quality: pending });
        return { applied: false, deferred: true, pending };
      }
      pending = null;
      applyNow(next);
      return { applied: true, deferred: false, pending: null };
    },
    flush,
    getPending: () => pending,
  };
}
// forward references, filled in by the owning later file (see README)
let ca, hw, hh, dt;
export const __late = {
  ca(v) {
    ca = v;
  },
  hw(v) {
    hw = v;
  },
  hh(v) {
    hh = v;
  },
  dt(v) {
    dt = v;
  },
};

export var rv = {};
  ar(rv, { create: () => ov, showcase: () => ik });
  export var tv = `
uniform sampler2D tNoise;
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return texture2D(tNoise, (i + f + 0.5) / 256.0).r; }
float fbm5(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++){ s += a * n2(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 17.3; a *= 0.5; } return s / 0.96875; }
float fbm3(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 3; i++){ s += a * n2(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 17.3; a *= 0.5; } return s / 0.875; }
`,
    nv = `
uniform vec3 uSunDir, uZen, uHor, uHorAway, uSunCol;
float skyToSun(vec3 d){ return clamp(dot(normalize(d.xz + vec2(1e-5)), normalize(uSunDir.xz)) * 0.5 + 0.5, 0.0, 1.0); }
vec3 horizonColor(vec3 d){
  float ts = skyToSun(d);
  vec3 c = mix(uHorAway, uHorAway * 1.25 + vec3(0.05, 0.03, 0.02), smoothstep(0.2, 0.75, ts));
  c = mix(c, uHor * vec3(1.9, 1.55, 1.2), pow(ts, 6.0));
  c = mix(c, vec3(1.0, 0.60, 0.24) * 3.4, pow(ts, 34.0));
  return c;
}
`;
  export function qM() {
    let e = new Uint8Array(262144),
      t = 2654435769,
      i = () => ((t ^= t << 13), (t >>>= 0), (t ^= t >>> 17), (t ^= t << 5), (t >>>= 0), t / 4294967296);
    for (let o = 0; o < 256 * 256; o++)
      ((e[o * 4] = i() * 256), (e[o * 4 + 1] = i() * 256), (e[o * 4 + 2] = i() * 256), (e[o * 4 + 3] = 255));
    let s = new li(e, 256, 256, $0, wi);
    return (
      (s.wrapS = s.wrapT = qs),
      (s.magFilter = s.minFilter = x0),
      (s.generateMipmaps = !1),
      (s.colorSpace = ci),
      (s.needsUpdate = !0),
      s
    );
  }
  export var H9 = `
// SALTLINE_SKY
precision highp float;
varying vec3 vDir;
uniform float uTime, uEnv, uFlash;
uniform vec3 uFlashDir;
${tv}
${nv}

void main(){
  vec3 d = normalize(vDir);
  float h = max(d.y, 0.0);
  float mu = dot(d, uSunDir);
  float s = max(mu, 0.0);
  float ts = skyToSun(d);

  // ---- clear sky behind / below the deck ----
  vec3 hc = horizonColor(d);
  vec3 midC = mix(vec3(0.15, 0.24, 0.36), vec3(0.72, 0.50, 0.34), pow(ts, 3.0));   // pale band above the fire
  vec3 clearC = mix(hc, midC, smoothstep(0.0, 0.17, h));
  clearC = mix(clearC, vec3(0.085, 0.145, 0.24), smoothstep(0.10, 0.5, h));
  // aureole (mie glow round the sun)
  clearC += uSunCol * vec3(1.0, 0.86, 0.68) * (pow(s, 8.0) * 0.14 + pow(s, 64.0) * 0.55 + pow(s, 600.0) * 2.2 + pow(s, 6000.0) * 14.0);

  // ---- cloud deck ----
  vec2 cuv = d.xz / (h + 0.10) * vec2(0.62, 0.95);          // rolls of cloud run roughly east-west
  vec2 wind = vec2(-0.012, 0.004) * uTime;
  vec2 q = cuv + wind;
  float warp = fbm3(q * 0.45 + 7.1);
  vec2 qq = q + (warp - 0.5) * 1.3;
  float dens = fbm5(qq);
  // rippled underside (ridged detail), fading with distance so the horizon does not alias
  float ridg = 1.0 - abs(2.0 * fbm3(qq * 3.1 + 5.0) - 1.0);
  dens = dens * 0.86 + (ridg - 0.6) * 0.16 * smoothstep(0.03, 0.25, h);
  float big = n2(q * 0.19 + 3.7);
  float body = dens * 0.74 + big * 0.36;
  float cov = smoothstep(0.31, 0.50, body);
  // the deck ends above the eastern horizon: clear, burning gap toward the sun; almost down to the sea elsewhere
  float edge = mix(0.030, 0.285, pow(ts, 1.7));
  float rag = (n2(q * 0.9 + 11.0) - 0.5) * 0.16 + (dens - 0.5) * 0.10;
  float deck = smoothstep(edge - 0.035, edge + 0.11, h + rag * (0.35 + ts));
  cov *= deck;
  // the sun always burns through a ragged hole in the gap, never sits behind solid cloud
  float hole = smoothstep(0.972, 0.9985, mu + (dens - 0.5) * 0.012);
  cov *= 1.0 - 0.93 * hole;
  // thin scud drifting in the gap (veils the sun a little, catches fire)
  float scud = smoothstep(0.55, 0.85, fbm3(q * vec2(0.55, 1.9) + 31.0)) * (1.0 - deck) * smoothstep(0.02, 0.10, h) * 0.55 * (1.0 - 0.8 * hole);

  // lighting: density gradient toward the sun = self shadowing of the underside relief
  vec2 sd = normalize(uSunDir.xz);
  float densS = fbm5(qq + sd * 0.22);
  float relief = clamp((dens - densS) * 4.5 + 0.5, 0.0, 1.0);
  float thick = smoothstep(0.40, 0.72, body);
  vec3 cool = mix(vec3(0.155, 0.195, 0.255), vec3(0.030, 0.042, 0.064), thick);       // slate, darker where the deck is thick
  cool *= 0.55 + 0.9 * relief * relief;
  cool += vec3(0.07, 0.10, 0.15) * pow(1.0 - thick, 3.0);                             // thin spots let cold light through
  // warm light raking the underside from the gap: strongest near the sun and near the deck edge
  float nearSun = pow(ts, 5.0) * exp(-max(h - edge, 0.0) * 4.5) * 0.9 + pow(s, 7.0) * 0.9;
  vec3 warm = (uHor * vec3(1.30, 0.66, 0.40)) * nearSun * (0.05 + 2.2 * relief * relief * relief) * 1.15;
  // burning rim where cloud thins at the edge of the gap
  float rim = cov * (1.0 - cov) * 4.0;
  warm += uSunCol * rim * pow(ts, 4.0) * (0.5 + 1.6 * pow(s, 6.0)) * (1.0 - 0.85 * hole);
  vec3 cloudC = cool + warm;
  // sheet lightning inside the deck
  float fl = uFlash * pow(max(dot(d, uFlashDir), 0.0), 5.0);
  cloudC += vec3(0.55, 0.68, 1.0) * fl * (0.4 + 2.2 * dens * dens);
  // aerial perspective: far cloud melts into the horizon colour
  cloudC = mix(cloudC, hc * 0.55 + cloudC * 0.45, exp(-h * 11.0));

  vec3 col = mix(clearC, cloudC, cov * 0.985);
  vec3 scudC = mix(vec3(0.10, 0.11, 0.14), uHor * 1.5, pow(ts, 3.0)) + uSunCol * pow(s, 24.0) * 2.0;
  col = mix(col, scudC, scud);

  // sun disk (not in the environment capture: the directional light is the sun there)
  float veil = (1.0 - cov * 0.92) * (1.0 - scud * 0.7);
  float disk = smoothstep(0.999905, 0.999955, mu);
  col += vec3(1.0, 0.80, 0.52) * disk * 110.0 * veil * (1.0 - uEnv);

  // below the horizon: sea haze / ground bounce (mostly hidden by geometry)
  if (d.y < 0.0) {
    float t = clamp(-d.y * 5.0, 0.0, 1.0);
    vec3 low = mix(uHorAway * 0.42, vec3(0.060, 0.064, 0.070), uEnv);
    low += uHor * 0.55 * pow(ts, 6.0) * exp(d.y * 7.0);
    col = mix(hc + uSunCol * pow(s, 48.0) * 1.5, low, smoothstep(0.0, 1.0, t));
  }
  // keep the PMREM free of fireflies
  col = mix(col, min(col, vec3(6.0)), uEnv);
  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
}`,
    O9 = `
varying vec3 vDir;
void main(){ vDir = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }`;
  export function V9(n) {
    return {
      tNoise: { value: n },
      uTime: { value: 0 },
      uEnv: { value: 0 },
      uFlash: { value: 0 },
      uFlashDir: { value: new K(-0.5, 0.5, -0.7).normalize() },
      uSunDir: { value: Z0.dir.clone() },
      uZen: { value: T0.zenith.clone() },
      uHor: { value: T0.horizon.clone() },
      uHorAway: { value: T0.horizonAway.clone() },
      uSunCol: { value: Z0.color.clone() },
    };
  }
  export function XM(n) {
    let e = new vn({
        name: "saltline-sky",
        side: ts,
        depthWrite: !1,
        depthTest: !0,
        fog: !1,
        toneMapped: !1,
        uniforms: V9(n),
        vertexShader: O9,
        fragmentShader: H9,
      }),
      t = new R0(2, 2, 2),
      i = new ht(t, e);
    return (
      (i.name = "sky"),
      (i.frustumCulled = !1),
      (i.renderOrder = -1e3),
      (i.castShadow = !1),
      (i.receiveShadow = !1),
      (i.matrixAutoUpdate = !1),
      { mesh: i, material: e, geometry: t }
    );
  }
  export function YM(n, e) {
    let t = new Pa(n),
      i = e.material.clone();
    ((i.uniforms.tNoise.value = e.material.uniforms.tNoise.value), (i.uniforms.uEnv.value = 1));
    let s = new mr(),
      o = new ht(e.geometry, i);
    ((o.frustumCulled = !1), s.add(o));
    let r = t.fromScene(s, 0, 0.1, 100);
    return (i.dispose(), t.dispose(), r);
  }
  export var $M = "// SALTLINE_SHADOW",
    e1 = null;
  export function ZM(n, e, t, i, s) {
    let o = Z0.dir.clone().normalize(),
      r = e.clone().add(t).multiplyScalar(0.5);
    (n.target.position.copy(r), n.position.copy(r).addScaledVector(o, 200), n.updateMatrixWorld(!0), n.target.updateMatrixWorld(!0));
    let a = new Je().lookAt(n.position, r, new K(0, 1, 0));
    (a.setPosition(n.position), a.invert());
    let l = new K(),
      c = 1 / 0,
      u = -1 / 0,
      f = 1 / 0,
      h = -1 / 0,
      p = 1 / 0,
      d = -1 / 0,
      m = (y, b, g) => {
        for (let E = 0; E < 8; E++) (l.set(E & 1 ? b.x : y.x, E & 2 ? b.y : y.y, E & 4 ? b.z : y.z).applyMatrix4(a), g(l));
      };
    (m(e, t, (y) => {
      ((c = Math.min(c, y.x)),
        (u = Math.max(u, y.x)),
        (f = Math.min(f, y.y)),
        (h = Math.max(h, y.y)),
        (p = Math.min(p, -y.z)),
        (d = Math.max(d, -y.z)));
    }),
      m(i, s, (y) => {
        p = Math.min(p, -y.z);
      }));
    let x = n.shadow.camera,
      v = 1;
    return (
      (x.left = c - v),
      (x.right = u + v),
      (x.bottom = f - v),
      (x.top = h + v),
      (x.near = Math.max(1, p - 4)),
      (x.far = d + 4),
      x.updateProjectionMatrix(),
      { width: x.right - x.left, height: x.top - x.bottom, depth: x.far - x.near }
    );
  }
  export function jM(n, { taps: e = 16, searchTaps: t = 8 } = {}) {
    let i = Yt.shadowmap_pars_fragment;
    e1 === null && (e1 = i);
    let s = e1,
      o = s.indexOf("float getShadow("),
      r = s.indexOf("vec2 cubeToUV"),
      a = s.lastIndexOf("// cubeToUV()", r);
    if ((a < o && (a = r), o < 0 || r < 0 || r < o))
      return (console.warn("[render] soft shadows: unexpected Three shader chunk layout, keeping stock PCF"), !1);
    let l = `
	${$M}
	const vec2 SL_FRUSTUM = vec2( ${n.width.toFixed(3)}, ${n.height.toFixed(3)} );   // metres across the shadow map
	const float SL_DEPTH = ${n.depth.toFixed(3)};                                       // metres across the depth range
	float slIGN( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }
	vec2 slVogel( int i, int n, float phi ) {
		float r = sqrt( ( float( i ) + 0.5 ) / float( n ) );
		float th = float( i ) * 2.39996323 + phi;
		return r * vec2( cos( th ), sin( th ) );
	}
	float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
		shadowCoord.xyz /= shadowCoord.w;
		vec3 sc = shadowCoord.xyz;
		vec3 dx = dFdx( sc ), dy = dFdy( sc );
		bool inFrustum = sc.x >= 0.0 && sc.x <= 1.0 && sc.y >= 0.0 && sc.y <= 1.0;
		if ( ! ( inFrustum && sc.z <= 1.0 ) ) return 1.0;
		// receiver plane depth bias: depth gradient of the receiver in shadow-map uv space
		float det = dx.x * dy.y - dx.y * dy.x;
		vec2 dz = vec2( 0.0 );
		if ( abs( det ) > 1e-12 ) dz = vec2( dy.y * dx.z - dx.y * dy.z, dx.x * dy.z - dy.x * dx.z ) / det;
		vec2 texel = 1.0 / shadowMapSize;
		float maxSlope = 0.0030 / max( texel.x, texel.y );      // never bias more than ~0.6 m per kernel
		dz = clamp( dz, vec2( - maxSlope ), vec2( maxSlope ) );
		float zr = sc.z + shadowBias - ( abs( dz.x ) * texel.x + abs( dz.y ) * texel.y ) * 0.35;
		float phi = slIGN( gl_FragCoord.xy ) * 6.2831853;
		// --- blocker search ---
		vec2 searchR = ( 0.55 * shadowRadius ) / SL_FRUSTUM;     // metres -> uv
		float blk = 0.0, nb = 0.0;
		for ( int i = 0; i < ${t}; i ++ ) {
			vec2 o = slVogel( i, ${t}, phi ) * searchR;
			float d = unpackRGBAToDepth( texture2D( shadowMap, sc.xy + o ) );
			float z = zr + dot( o, dz );
			if ( d < z ) { blk += d; nb += 1.0; }
		}
		if ( nb < 0.5 ) return 1.0;
		float avg = blk / nb;
		// --- penumbra: grows with blocker distance (sun half-angle scaled up for look) ---
		float distM = max( zr - avg, 0.0 ) * SL_DEPTH;
		float penM = clamp( distM * 0.022 * shadowRadius, 0.012 * shadowRadius, 0.60 * shadowRadius );
		vec2 filtR = max( vec2( penM ) / SL_FRUSTUM, texel * 1.25 );
		float lit = 0.0;
		for ( int i = 0; i < ${e}; i ++ ) {
			vec2 o = slVogel( i, ${e}, phi + 1.7 ) * filtR;
			float d = unpackRGBAToDepth( texture2D( shadowMap, sc.xy + o ) );
			lit += step( zr + dot( o, dz ), d );
		}
		lit /= float( ${e} );
		// fade to lit at the very edge of the map so the frustum border never shows
		vec2 e = min( sc.xy, 1.0 - sc.xy );
		lit = mix( 1.0, lit, smoothstep( 0.0, 0.02, min( e.x, e.y ) ) );
		return mix( 1.0, lit, shadowIntensity );
	}

	`;
    return ((Yt.shadowmap_pars_fragment = s.slice(0, o) + l + s.slice(a)), !0);
  }
  export function KM() {
    e1 !== null && (Yt.shadowmap_pars_fragment = e1);
  }
  export var JM = $M;
  export var iv = "// SALTLINE_POST",
    sg = "0.05",
    e_ = "0.05",
    W9 = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    ao = `
varying vec2 vUv;
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float luma(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
`,
    sv = `
uniform sampler2D tAdapt; uniform float uExposure, uKey, uMinE, uMaxE, uAuto;
float slExposure(){ float a = texture2D(tAdapt, vec2(0.5)).r; return uExposure * mix(1.0, clamp(pow(uKey / max(a, 1e-4), 0.85), uMinE, uMaxE), uAuto); }
`,
    G9 = `${ao}
uniform sampler2D tDepth;
void main(){ gl_FragDepth = texture2D(tDepth, vUv).r; gl_FragColor = vec4(0.0); }`,
    q9 = `${ao}
uniform sampler2D tDepth; uniform float uNear, uFar;
void main(){
  // exact texel fetch: sampling at a texel corner would pick rows unpredictably and band the AO on grazing floors
  ivec2 p = min(ivec2(gl_FragCoord.xy) * 2, textureSize(tDepth, 0) - 1);
  float d = texelFetch(tDepth, p, 0).r;
  float z = d < ${sg} ? 0.01 : (uNear * uFar) / (uFar - d * (uFar - uNear));
  gl_FragColor = vec4(z, 0.0, 0.0, 1.0);
}`,
    X9 = `${ao}
uniform sampler2D tDepthHalf; uniform vec2 uTanHalf, uTexel; uniform float uRadius, uIntensity, uAspect;
vec3 vpos(vec2 uv, float z){ return vec3((uv * 2.0 - 1.0) * uTanHalf * z, -z); }
void main(){
  float z0 = texture2D(tDepthHalf, vUv).r;
  if (z0 < ${e_} || z0 > 140.0) { gl_FragColor = vec4(1.0); return; }
  vec3 P = vpos(vUv, z0);
  vec2 ox = vec2(uTexel.x, 0.0), oy = vec2(0.0, uTexel.y);
  float zl = texture2D(tDepthHalf, vUv - ox).r, zr = texture2D(tDepthHalf, vUv + ox).r;
  float zd = texture2D(tDepthHalf, vUv - oy).r, zu = texture2D(tDepthHalf, vUv + oy).r;
  vec3 dx = abs(zl - z0) < abs(zr - z0) ? P - vpos(vUv - ox, zl) : vpos(vUv + ox, zr) - P;
  vec3 dy = abs(zd - z0) < abs(zu - z0) ? P - vpos(vUv - oy, zd) : vpos(vUv + oy, zu) - P;
  vec3 n = normalize(cross(dx, dy));
  float R = uRadius * (0.6 + 0.4 * clamp(z0 / 12.0, 0.0, 1.0));
  float rUv = clamp(R / (2.0 * z0 * uTanHalf.y), 3.0 * uTexel.y, 0.14);
  float R2 = R * R;
  float rot = ign(gl_FragCoord.xy) * 6.2831853;
  float sum = 0.0;
  for (int i = 0; i < AO_TAPS; i++) {
    float a = (float(i) + 0.5) / float(AO_TAPS);
    float th = a * 6.2831853 * 3.0 + rot;
    vec2 o = vec2(cos(th), sin(th)) * a * rUv; o.x /= uAspect;
    vec2 uv2 = vUv + o;
    float z2 = texture2D(tDepthHalf, uv2).r;
    vec3 v = vpos(uv2, z2) - P;
    float vv = dot(v, v), vn = dot(v, n);
    float f = max(R2 - vv, 0.0);
    sum += f * f * f * max((vn - (0.015 + 0.004 * z0)) / (vv + 0.004), 0.0);
  }
  float ao = max(0.0, 1.0 - uIntensity * sum * 5.0 / (R2 * R2 * R2 * float(AO_TAPS)));
  ao = mix(ao, 1.0, smoothstep(70.0, 140.0, z0));
  gl_FragColor = vec4(ao, ao, ao, 1.0);
}`,
    Y9 = `${ao}
uniform sampler2D tDepthHalf, tShadow;
uniform mat4 uShadowMatrix, uCamWorld;
uniform vec3 uCamPos, uSunRad, uAmb;
uniform vec2 uTanHalf;
uniform float uHasShadow, uMaxDist, uSigma, uFarZ, uFarHaze, uFlicker;
// interior air: up to 4 boxes, each yawed (OBB): uHzC = centre.xyz + cos(yaw), uHzH = half extents.xyz + sin(yaw), uHzD = extra
// extinction per box (-1 = clear air); an unused slot has negative half extents. Where boxes overlap the lowest slot wins.
uniform vec4 uHzC[4], uHzH[4], uHzD;
// big outdoor maps (campus): uHazeH > 0 = aerosol scale height above uGroundY (the terrain under the camera), so the air thins
// with altitude; uFogFar > 0 = camera far: geometry fogs fully before the far plane and the sky below the horizon becomes that fog,
// so the world never ends in a line. uSkyOn: the fog colour is the sky dome's own horizon (tSkyH equirect, as campus/env/sky.js).
uniform float uGroundY, uHazeH, uFogFar, uSkyOn, uSkyYaw, uSkyGain;
uniform vec3 uSkyHaze;
uniform sampler2D tSkyH;
${nv}
float shape(float h){
  if (uHazeH <= 0.0) return 0.30 + 0.70 * exp(-max(h, 0.0) / 5.5);
  float a = max(h - uGroundY, 0.0);
  return 0.30 * exp(-a / uHazeH) + 0.70 * exp(-a / 5.5);
}
// integral of exp(-max(h - uGroundY, 0) / H) along a straight segment of length L from height hA to hB
float odExp(float hA, float hB, float L, float H){
  float a = max(hA - uGroundY, 0.0), b = max(hB - uGroundY, 0.0), dh = b - a;
  if (abs(dh) < 1e-3 * H) return L * exp(-0.5 * (a + b) / H);
  return L * H / dh * (exp(-a / H) - exp(-b / H));
}
vec3 skyHorizon(vec3 rd){
  vec3 d = normalize(vec3(rd.x, 0.02, rd.z));
  float u = (atan(d.z, d.x) - uSkyYaw) / 6.2831853 + 0.5, v = 0.5 + asin(d.y) / 3.14159265;
  vec3 c = (texture2D(tSkyH, vec2(fract(u - 0.004), v)).rgb + texture2D(tSkyH, vec2(fract(u), v)).rgb + texture2D(tSkyH, vec2(fract(u + 0.004), v)).rgb) * (uSkyGain / 3.0);
  return mix(c, uSkyHaze, exp(-0.02 * 9.0) * 0.45);
}
float hg(float mu, float g){ float g2 = g * g; return (1.0 - g2) / (12.566371 * pow(max(1.0 + g2 - 2.0 * g * mu, 1e-4), 1.5)); }
float sunVis(vec3 p){
  vec4 sc = uShadowMatrix * vec4(p, 1.0);
  if (sc.x < 0.0 || sc.x > 1.0 || sc.y < 0.0 || sc.y > 1.0 || sc.z > 1.0 || sc.z < 0.0) return 1.0;
  float d = dot(texture2D(tShadow, sc.xy), vec4(0.99609375, 0.99609375 / 256.0, 0.99609375 / 65536.0, 1.0 / 16777216.0));
  return step(sc.z - 0.0006, d);
}
void main(){
  float z = texture2D(tDepthHalf, vUv).r;
  if (z < ${e_}) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
  vec3 vd = vec3((vUv * 2.0 - 1.0) * uTanHalf, -1.0);
  float rl = length(vd);
  vec3 rd = normalize(mat3(uCamWorld) * vd);
  float dist = z * rl;
  bool isSky = z > uFarZ * 0.97;
  float maxD = min(dist, isSky ? uMaxDist * 0.55 : uMaxDist);
  float mu = dot(rd, uSunDir);
  // two-lobe phase: tight forward lobe for the gold glow toward the sun + a broad lobe so side-lit shafts stay visible
  float ph = min(hg(mu, 0.78) * 0.55 + hg(mu, 0.25) * 0.45, 1.15);
  float j = ign(gl_FragCoord.xy);
  vec3 acc = vec3(0.0); float T = 1.0; float tPrev = 0.0;
  for (int i = 0; i < VOL_STEPS; i++) {
    float f = (float(i) + 1.0) / float(VOL_STEPS);
    float t1 = maxD * f * (0.35 + 0.65 * f);              // denser sampling near the eye
    float ds = t1 - tPrev;
    vec3 p = uCamPos + rd * (tPrev + ds * j);
    float sh = uHasShadow > 0.5 ? sunVis(p) : 1.0;
    // dusty interior (the shed): thicker air so sun shafts through doors, louvres and roof holes read; less sky ambient
    float inb = 0.0, bDust = 0.0;
    for (int k = 3; k >= 0; k--) {
      vec3 d = p - uHzC[k].xyz;
      vec3 a = abs(vec3(d.x * uHzC[k].w - d.z * uHzH[k].w, d.y, d.x * uHzH[k].w + d.z * uHzC[k].w));
      float ik = step(a.x, uHzH[k].x) * step(a.y, uHzH[k].y) * step(a.z, uHzH[k].z);
      bDust = mix(bDust, uHzD[k], ik); inb = max(inb, ik);
    }
    float ext = uSigma * shape(p.y) * (1.0 + bDust * inb);
    float Ti = exp(-ext * ds);
    // art direction: beams near the eye read strongly (shafts between stacks), the far field stays a restrained veil
    float nearW = mix(2.3, 0.55, smoothstep(4.0, 85.0, tPrev + ds * j));
    vec3 src = uSunRad * (ph * sh * mix(nearW, 1.6, inb)) + uAmb * (0.40 + 0.60 * sh) * mix(1.0, 0.22, inb);
    acc += T * src * (1.0 - Ti);
    T *= Ti; tPrev = t1;
  }
  // analytic continuation for far geometry (ship, cranes, skyline): fades into the horizon colour of that direction
  vec3 hcol = uSkyOn > 0.5 ? skyHorizon(rd) : horizonColor(rd) * 0.50 + uAmb * 0.6;
  if (!isSky && dist > uMaxDist) {
    float h1 = uCamPos.y + rd.y * uMaxDist, h2 = uCamPos.y + rd.y * dist;
    float L = dist - uMaxDist;
    float tau = uHazeH > 0.0 ? uSigma * uFarHaze * (0.30 * odExp(h1, h2, L, uHazeH) + 0.70 * odExp(h1, h2, L, 5.5))
                             : uSigma * uFarHaze * L * 0.5 * (shape(h1) + shape(h2));
    if (uFogFar > 0.0) tau += 7.0 * smoothstep(uFogFar * 0.5, uFogFar * 0.96, dist);
    float Tf = exp(-tau);
    acc += T * hcol * (1.0 - Tf);
    T *= Tf;
  }
  // below the horizon nothing was drawn (past the far plane): that is fully fogged ground, not sky
  if (isSky && uFogFar > 0.0 && rd.y < 0.0) {
    float w = smoothstep(0.0, -0.015, rd.y);
    acc = mix(acc, hcol, w); T *= 1.0 - w;
  }
  gl_FragColor = vec4(acc, T);
}`,
    QM = `${ao}
uniform sampler2D tSrc, tDepthHalf; uniform vec2 uDir;
void main(){
  float z0 = texture2D(tDepthHalf, vUv).r;
  float zc = min(z0, 300.0);
  vec4 acc = vec4(0.0); float ws = 0.0;
  for (int i = -3; i <= 3; i++) {
    vec2 uv = vUv + uDir * float(i);
    float z = min(texture2D(tDepthHalf, uv).r, 300.0);
    float w = (1.0 - abs(float(i)) * 0.22) * max(0.0, 1.0 - abs(z - zc) / (BLUR_TOL * zc + 0.02));
    acc += texture2D(tSrc, uv) * w; ws += w;
  }
  gl_FragColor = ws > 1e-4 ? acc / ws : texture2D(tSrc, vUv);
}`,
    $9 = `${ao}
uniform sampler2D tColor, tDepth, tDepthHalf, tAO, tVol;
uniform vec2 uHalfRes; uniform float uNear, uFar, uAoOn, uVolOn, uAoStrength;
${sv}
void main(){
  vec3 col = max(texture2D(tColor, vUv).rgb, vec3(0.0));
  float d = texture2D(tDepth, vUv).r;
  if (d >= ${sg}) {
    float z = (uNear * uFar) / (uFar - d * (uFar - uNear));
    // joint bilateral upsample of the half-res buffers
    vec2 hp = vUv * uHalfRes - 0.5; vec2 f = fract(hp); vec2 base = (floor(hp) + 0.5) / uHalfRes; vec2 tx = 1.0 / uHalfRes;
    float ao = 0.0; vec4 vol = vec4(0.0); float ws = 0.0;
    float zc = min(z, 300.0);
    for (int k = 0; k < 4; k++) {
      vec2 o = vec2(float(k & 1), float(k >> 1));
      vec2 uv = base + o * tx;
      float zh = min(texture2D(tDepthHalf, uv).r, 300.0);
      float w = (o.x > 0.5 ? f.x : 1.0 - f.x) * (o.y > 0.5 ? f.y : 1.0 - f.y);
      w *= 1.0 / (0.015 + abs(zh - zc) / zc) ;
      w = max(w, 1e-5);
      ao += texture2D(tAO, uv).r * w; vol += texture2D(tVol, uv) * w; ws += w;
    }
    ao /= ws; vol /= ws;
    if (uAoOn > 0.5 && d < 0.99999) {
      // occlusion belongs to ambient light: fade it out on brightly lit pixels so sunlit surfaces never get dirty halos
      float lit = smoothstep(0.16, 0.85, luma(col) * slExposure());
      float a = mix(1.0, ao, uAoStrength * (1.0 - 0.8 * lit));
      col *= mix(vec3(a), vec3(1.0), vec3(0.0, 0.03, 0.07));      // faintly cool occlusion
    }
    if (uVolOn > 0.5) col = col * vol.a + vol.rgb;
  }
  gl_FragColor = vec4(col, 1.0);
}`,
    Z9 = `${ao}
uniform sampler2D tColor, tDepth; uniform mat4 uInvViewProj, uPrevViewProj; uniform float uShutter; uniform vec2 uRes;
void main(){
  vec4 c0 = texture2D(tColor, vUv);
  float d = texture2D(tDepth, vUv).r;
  if (d < ${sg}) { gl_FragColor = c0; return; }
  vec4 wp = uInvViewProj * vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); wp /= wp.w;
  vec4 pc = uPrevViewProj * wp;
  vec2 puv = pc.xy / max(pc.w, 1e-4) * 0.5 + 0.5;
  vec2 vel = (vUv - puv) * uShutter;
  float len = length(vel);
  if (pc.w <= 0.0 || len * uRes.y < 0.75) { gl_FragColor = c0; return; }
  vel *= min(1.0, 0.018 / len);
  float j = ign(gl_FragCoord.xy) - 0.5;
  vec3 acc = c0.rgb; float ws = 1.0;
  for (int i = 0; i < 9; i++) {
    vec2 uv = vUv + vel * ((float(i) + 0.5 + j) / 9.0 - 0.5);
    float w = texture2D(tDepth, uv).r < ${sg} ? 0.0 : 1.0;
    acc += texture2D(tColor, uv).rgb * w; ws += w;
  }
  gl_FragColor = vec4(acc / ws, 1.0);
}`,
    j9 = `${ao}
uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uFirst;
vec3 s(vec2 o){ return min(max(texture2D(tSrc, vUv + o * uTexel).rgb, vec3(0.0)), vec3(400.0)); }
float kw(vec3 c){ return 1.0 / (1.0 + luma(c) * 0.08); }
void main(){
  vec3 a = s(vec2(-2.0, 2.0)), b = s(vec2(0.0, 2.0)), c = s(vec2(2.0, 2.0));
  vec3 d = s(vec2(-2.0, 0.0)), e = s(vec2(0.0, 0.0)), f = s(vec2(2.0, 0.0));
  vec3 g = s(vec2(-2.0, -2.0)), h = s(vec2(0.0, -2.0)), i = s(vec2(2.0, -2.0));
  vec3 j = s(vec2(-1.0, 1.0)), k = s(vec2(1.0, 1.0)), l = s(vec2(-1.0, -1.0)), m = s(vec2(1.0, -1.0));
  vec3 col;
  if (uFirst > 0.5) {
    // partial Karis average on the first downsample: tames fireflies without killing the sun
    vec3 g0 = (a + b + d + e) * 0.25, g1 = (b + c + e + f) * 0.25, g2 = (d + e + g + h) * 0.25, g3 = (e + f + h + i) * 0.25, g4 = (j + k + l + m) * 0.25;
    float w0 = kw(g0) * 0.125, w1 = kw(g1) * 0.125, w2 = kw(g2) * 0.125, w3 = kw(g3) * 0.125, w4 = kw(g4) * 0.5;
    col = (g0 * w0 + g1 * w1 + g2 * w2 + g3 * w3 + g4 * w4) / (w0 + w1 + w2 + w3 + w4);
  } else {
    col = e * 0.125 + (a + c + g + i) * 0.03125 + (b + d + f + h) * 0.0625 + (j + k + l + m) * 0.125;
  }
  gl_FragColor = vec4(col, 1.0);
}`,
    K9 = `${ao}
uniform sampler2D tLow, tHigh; uniform vec2 uTexel; uniform float uMix;
void main(){
  vec2 o = uTexel;
  vec3 t = texture2D(tLow, vUv).rgb * 4.0;
  t += (texture2D(tLow, vUv + vec2(o.x, 0.0)).rgb + texture2D(tLow, vUv - vec2(o.x, 0.0)).rgb + texture2D(tLow, vUv + vec2(0.0, o.y)).rgb + texture2D(tLow, vUv - vec2(0.0, o.y)).rgb) * 2.0;
  t += texture2D(tLow, vUv + o).rgb + texture2D(tLow, vUv - o).rgb + texture2D(tLow, vUv + vec2(o.x, -o.y)).rgb + texture2D(tLow, vUv + vec2(-o.x, o.y)).rgb;
  t *= 1.0 / 16.0;
  gl_FragColor = vec4(mix(texture2D(tHigh, vUv).rgb, t, uMix), 1.0);
}`,
    J9 = `${ao}
uniform sampler2D tSrc; uniform vec2 uDir; uniform float uThreshold;
${sv}
void main(){
  float thr = uThreshold / max(slExposure(), 0.2);
  vec3 acc = vec3(0.0); float ws = 0.0;
  for (int i = -7; i <= 7; i++) {
    float x = float(i); float w = exp(-x * x / 18.0);
    vec3 c = texture2D(tSrc, vUv + uDir * x).rgb;
    c = max(c - vec3(thr), vec3(0.0));
    acc += c * w; ws += w;
  }
  gl_FragColor = vec4(acc / ws, 1.0);
}`,
    Q9 = `${ao}
uniform sampler2D tPrev, tLum, tDepth; uniform vec2 uSunUv; uniform float uSunOn, uRate, uVisRate, uAspect;
void main(){
  float ls = 0.0, ws = 0.0;
  for (int y = 0; y < 5; y++) for (int x = 0; x < 7; x++) {
    vec2 uv = (vec2(float(x), float(y)) + 0.5) / vec2(7.0, 5.0);
    vec2 c = uv - 0.5;
    float w = 1.0 - 0.75 * smoothstep(0.1, 0.55, length(c));       // centre-weighted metering
    float l = luma(texture2D(tLum, uv).rgb);
    w *= texture2D(tDepth, uv).r < ${sg} ? 0.08 : 1.0;                 // the viewmodel must not drive exposure (ADS)
    ls += log(max(l, 1e-4)) * w; ws += w;
  }
  float avg = clamp(exp(ls / ws), 0.002, 40.0);
  float vis = 0.0;
  for (int i = 0; i < 12; i++) {
    float r = sqrt((float(i) + 0.5) / 12.0) * 0.011; float th = float(i) * 2.39996323;
    vec2 uv = uSunUv + vec2(cos(th) / uAspect, sin(th)) * r;
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) vis += 1.0;
    else vis += step(0.99999, texture2D(tDepth, uv).r);
  }
  vis = vis / 12.0 * uSunOn;
  vec4 prev = texture2D(tPrev, vec2(0.5));
  float a = mix(prev.r, avg, uRate);
  if (!(a > 0.0) || a > 1e4) a = avg;                                 // NaN / first-frame guard
  float v = mix(prev.g, vis, uVisRate);
  if (!(v >= 0.0)) v = vis;
  gl_FragColor = vec4(a, v, 0.0, 1.0);
}`,
    ek = `${ao}
${tv}
uniform float uAspect;
void main(){
  vec2 p = vUv * vec2(uAspect, 1.0);
  float acc = 0.0;
  for (int i = 0; i < 70; i++) {
    float fi = float(i);
    vec2 c = vec2(hash12(vec2(fi, 1.7)), hash12(vec2(fi, 9.2))) * vec2(uAspect, 1.0);
    float sz = mix(0.012, 0.085, pow(hash12(vec2(fi, 4.4)), 3.0));
    float r = length(p - c) / sz;
    float disc = smoothstep(1.0, 0.86, r) * (0.35 + 0.65 * smoothstep(0.35, 0.98, r));
    acc += disc * mix(0.15, 0.7, hash12(vec2(fi, 6.1)));
  }
  float smudge = fbm5(vUv * vec2(5.0, 9.0) + 3.0) * fbm3(vUv * 2.3 + 9.0);
  float streaks = pow(n2(vec2(vUv.x * 90.0, vUv.y * 2.0)), 4.0) * 0.25;
  float v = acc * 0.55 + smudge * 0.9 + streaks;
  v *= 0.45 + 0.9 * smoothstep(0.15, 0.75, length(vUv - 0.5));
  gl_FragColor = vec4(vec3(v) * vec3(1.0, 0.96, 0.9), 1.0);
}`,
    tk = `${ao}
uniform sampler2D tScene, tBloom, tBlur, tStreak, tDirt;
${sv}
uniform vec3 uSunCol;
uniform vec2 uSunUv;
uniform float uTime, uAspect, uBloom, uDirt, uStreak, uFlare, uCA, uVignette;
uniform float uDamage, uLowHealth, uAds, uFlash, uFade, uSaturation, uSunOn, uThunder, uAgxMix;

// ---- AgX (Filament/Blender fit, as in three.js) ----
const mat3 SL_REC2020_TO_SRGB = mat3(vec3(1.6605, -0.1246, -0.0182), vec3(-0.5876, 1.1329, -0.1006), vec3(-0.0728, -0.0083, 1.1187));
const mat3 SL_SRGB_TO_REC2020 = mat3(vec3(0.6274, 0.0691, 0.0164), vec3(0.3293, 0.9195, 0.0880), vec3(0.0433, 0.0113, 0.8956));
vec3 slAgxContrast(vec3 x){ vec3 x2 = x * x; vec3 x4 = x2 * x2; return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232; }
vec3 slAgx(vec3 color){
  const mat3 inset = mat3(vec3(0.856627153315983, 0.137318972929847, 0.11189821299995), vec3(0.0951212405381588, 0.761241990602591, 0.0767994186031903), vec3(0.0482516061458583, 0.101439036467562, 0.811302368396859));
  const mat3 outset = mat3(vec3(1.1271005818144368, -0.1413297634984383, -0.14132976349843826), vec3(-0.11060664309660323, 1.157823702216272, -0.11060664309660294), vec3(-0.016493938717834573, -0.016493938717834257, 1.2519364065950405));
  const float minEv = -12.47393, maxEv = 4.026069;
  color = inset * (SL_SRGB_TO_REC2020 * color);
  color = clamp((log2(max(color, 1e-10)) - minEv) / (maxEv - minEv), 0.0, 1.0);
  color = slAgxContrast(color);
  // "punchy"-style look: a little more contrast and chroma than the base AgX rendering
  float l = dot(color, vec3(0.2126, 0.7152, 0.0722));
  color = pow(max(color, vec3(0.0)), vec3(LOOK_POWER));
  color = l + (color - l) * LOOK_SAT;
  color = outset * color;
  color = pow(max(color, vec3(0.0)), vec3(2.2));
  return clamp(SL_REC2020_TO_SRGB * color, 0.0, 1.0);
}
vec3 slRRTODT(vec3 v){ vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
vec3 slAces(vec3 c){
  const mat3 inM = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
  const mat3 outM = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
  return clamp(outM * slRRTODT(inM * (c * 1.3)), 0.0, 1.0);
}
vec3 toSRGB(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }

vec3 flare(vec2 uv, vec2 sun, float vis){
  vec2 asp = vec2(uAspect, 1.0);
  vec2 p = (uv - 0.5) * asp, s = (sun - 0.5) * asp;
  vec2 dv = p - s; float r = length(dv);
  vec3 c = vec3(0.0);
  // veiling glare + a few soft diffraction spikes
  float ang = atan(dv.y, dv.x);
  float spikes = pow(abs(cos(ang * 3.0 + 0.4)), 24.0) + 0.6 * pow(abs(cos(ang * 4.0 - 1.1)), 40.0);
  c += uSunCol * (0.020 / (r * r * 9.0 + 0.010) + 0.10 * exp(-r * 3.2));
  c += uSunCol * spikes * 0.30 * exp(-r * 5.5);
  // ghosts along the sun -> centre axis
  vec3 g = vec3(0.0);
  float k0 = length(p + s * 0.38);  g += vec3(0.30, 0.75, 0.55) * smoothstep(0.085, 0.06, k0) * 0.050;
  float k1 = length(p + s * 0.82);  g += vec3(0.85, 0.45, 0.25) * smoothstep(0.045, 0.030, k1) * 0.075;
  float k2 = length(p + s * 1.35);  g += vec3(0.35, 0.50, 0.95) * smoothstep(0.17, 0.12, k2) * (0.4 + 0.6 * smoothstep(0.05, 0.16, k2)) * 0.040;
  float k3 = length(p - s * 0.45);  g += vec3(0.80, 0.70, 0.35) * smoothstep(0.030, 0.018, k3) * 0.060;
  // halo ring opposite the sun
  float hr = length(p + s * 0.15);
  g += vec3(0.45, 0.55, 0.85) * exp(-pow((hr - 0.52) * 16.0, 2.0)) * 0.035 * smoothstep(0.1, 0.5, length(s));
  c += g * uSunCol * 2.4;
  return c * vis;
}

void main(){
  vec2 c = vUv - 0.5;
  float r2 = dot(c * vec2(uAspect, 1.0), c * vec2(uAspect, 1.0)) / (0.25 * (uAspect * uAspect + 1.0));   // 0 centre .. 1 corner
  vec4 ad = texture2D(tAdapt, vec2(0.5));
  // radial chromatic aberration (tiny; grows a little when hurt)
  vec2 off = c * r2 * (uCA + uDamage * 0.006);
  vec3 col = vec3(texture2D(tScene, vUv + off).r, texture2D(tScene, vUv).g, texture2D(tScene, vUv - off).b);
  // ADS: soften the periphery
  vec3 soft = texture2D(tBlur, vUv).rgb;
  col = mix(col, soft, uAds * 0.2 * smoothstep(0.55, 1.0, r2));   // FolkTown: keep sights + target crisp
  // bloom (energy conserving mix), lens dirt, anamorphic streak
  vec3 bloom = texture2D(tBloom, vUv).rgb;
  vec3 dirt = texture2D(tDirt, vUv).rgb;
  col = mix(col, bloom, uBloom);
  col += bloom * dirt * uDirt;
  col += texture2D(tStreak, vUv).rgb * vec3(0.45, 0.62, 1.0) * uStreak;
  // sun glare + flare (occlusion-tested)
  float vis = ad.g * uSunOn;
  if (vis > 0.002) { vec3 fl = flare(vUv, uSunUv, vis) * uFlare; col += fl * (1.0 + dirt * 1.5); }
  // exposure: manual * eye adaptation
  col *= slExposure();
  col += vec3(1.0, 0.97, 0.9) * uFlash * 2.5;
  // filmic curve: ACES (Hill fit) for punch and burning oranges, pulled toward AgX so highlights roll off to white
  col = mix(slAces(col), slAgx(col), uAgxMix);

  // ---- grade (display-linear) ----
  float l = luma(col);
  // split tone: teal shadows, warm highlights
  vec3 sh = vec3(0.80, 1.01, 1.13), hi = vec3(1.07, 1.0, 0.90);
  col *= mix(sh, hi, smoothstep(0.03, 0.55, l));
  // gentle S-curve
  col = mix(col, col * col * (3.0 - 2.0 * col), 0.22);
  // lifted, slightly teal blacks
  col = col * 0.988 + vec3(0.006, 0.0085, 0.011);
  // saturation (gameplay driven)
  float sat = uSaturation * (1.0 - 0.65 * uLowHealth) * (1.0 - 0.5 * uDamage);
  l = luma(col);
  col = mix(vec3(l), col, sat);
  // vignette: base + low health + ADS tightening
  float vig = uVignette + uLowHealth * 0.55 + uAds * 0.04;
  float vr = smoothstep(0.15 + uAds * 0.15, 1.05, r2);
  col *= 1.0 - vig * vr * vr * (3.0 - 2.0 * vr) ;
  // damage: red-edged pulse
  float edge = smoothstep(0.18, 1.0, r2);
  col = mix(col, vec3(0.55, 0.02, 0.01) * (0.35 + l), clamp(uDamage * edge * 0.85 + uLowHealth * edge * edge * 0.25 * (0.75 + 0.25 * sin(uTime * 5.0)), 0.0, 1.0));
  col *= 1.0 - uFade;
  col = toSRGB(clamp(col, 0.0, 1.0));
  gl_FragColor = vec4(col, dot(col, vec3(0.299, 0.587, 0.114)));
}`,
    nk = `${ao}
uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uTime, uGrain, uSharpen, uFxaa;
void main(){
  vec4 M = texture2D(tSrc, vUv);
  vec3 col = M.rgb;
  vec4 NW = texture2D(tSrc, vUv + vec2(-1.0, -1.0) * uTexel), NE = texture2D(tSrc, vUv + vec2(1.0, -1.0) * uTexel);
  vec4 SW = texture2D(tSrc, vUv + vec2(-1.0, 1.0) * uTexel), SE = texture2D(tSrc, vUv + vec2(1.0, 1.0) * uTexel);
  float lMin = min(M.a, min(min(NW.a, NE.a), min(SW.a, SE.a)));
  float lMax = max(M.a, max(max(NW.a, NE.a), max(SW.a, SE.a)));
  float contrast = lMax - lMin;
  if (uFxaa > 0.5 && contrast > max(0.0312, lMax * 0.10)) {
    vec2 dir = vec2(-((NW.a + NE.a) - (SW.a + SE.a)), (NW.a + SW.a) - (NE.a + SE.a));
    float dirReduce = max((NW.a + NE.a + SW.a + SE.a) * 0.03125, 0.0078125);
    float rcp = 1.0 / (min(abs(dir.x), abs(dir.y)) + dirReduce);
    dir = clamp(dir * rcp, vec2(-8.0), vec2(8.0)) * uTexel;
    vec4 A = 0.5 * (texture2D(tSrc, vUv + dir * (1.0 / 3.0 - 0.5)) + texture2D(tSrc, vUv + dir * (2.0 / 3.0 - 0.5)));
    vec4 B = A * 0.5 + 0.25 * (texture2D(tSrc, vUv - dir * 0.5) + texture2D(tSrc, vUv + dir * 0.5));
    col = (B.a < lMin || B.a > lMax) ? A.rgb : B.rgb;
  }
  // light unsharp mask, backed off on strong edges (those belong to FXAA)
  vec3 blur = (NW.rgb + NE.rgb + SW.rgb + SE.rgb) * 0.25;
  col += (M.rgb - blur) * uSharpen * (1.0 - smoothstep(0.04, 0.22, contrast));
  // animated, luminance-weighted film grain
  vec2 seed = gl_FragCoord.xy + fract(uTime * vec2(7.31, 3.17)) * vec2(311.7, 173.3);
  float g = hash12(seed) + hash12(seed + 57.3) - 1.0;
  float l = dot(col, vec3(0.299, 0.587, 0.114));
  col += g * uGrain * mix(1.0, 0.30, smoothstep(0.25, 0.9, l)) * (0.35 + 0.65 * smoothstep(0.0, 0.08, l));
  // dither against banding in the sky gradients
  col += (hash12(gl_FragCoord.xy * 1.37 + 11.0) + hash12(gl_FragCoord.xy * 0.71 + 3.0) - 1.0) / 255.0;
  gl_FragColor = vec4(col, 1.0);
}`;
__late_common.ao(ao);
  export function t_(n, e, { noiseTex: t }) {
    let i = new pt();
    (i.setAttribute("position", new nt(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)),
      i.setAttribute("uv", new nt(new Float32Array([0, 0, 2, 0, 0, 2]), 2)));
    let s = new ht(i, null);
    s.frustumCulled = !1;
    let o = new Mr(-1, 1, 1, -1, 0, 1),
      r = [],
      a = (me, ge, ce, P = {}) => {
        let D = new vn({
          name: "post-" + me,
          vertexShader: W9,
          fragmentShader: `${iv} ${me}
${ge}`,
          uniforms: ce,
          depthTest: !1,
          depthWrite: !1,
          blending: qo,
          toneMapped: !1,
          ...P,
        });
        return (r.push(D), D);
      };
    function l(me, ge) {
      ((s.material = me), n.setRenderTarget(ge), n.render(s, o));
    }
    let c = ro,
      u = wi,
      f = x0,
      h = Dn,
      p = (me = c, ge = f, ce = {}) => {
        let P = new Zn(4, 4, {
          type: me,
          format: $0,
          minFilter: ge,
          magFilter: ge,
          depthBuffer: !1,
          stencilBuffer: !1,
          generateMipmaps: !1,
          ...ce,
        });
        return ((P.texture.generateMipmaps = !1), P);
      },
      d = () => e.quality,
      m = () => ({
        uSunDir: { value: Z0.dir.clone() },
        uZen: { value: T0.zenith.clone() },
        uHor: { value: T0.horizon.clone() },
        uHorAway: { value: T0.horizonAway.clone() },
        uSunCol: { value: Z0.color.clone() },
      }),
      x = {
        volSunScale: 0.85,
        volAmbient: 0.2,
        volSigma: 0.0034,
        volMaxDist: 170,
        volFarHaze: 0.42,
        volInteriorDust: 6,
        aoRadius: 0.9,
        aoIntensity: 1.6,
        aoStrength: 0.95,
        bloom: 0.065,
        bloomMix: 0.62,
        dirt: 0.1,
        streak: 0.03,
        streakThreshold: 2.2,
        flare: 0.16,
        key: 0.12,
        minExposure: 0.6,
        maxExposure: 2,
        adaptTau: 1.5,
        agxMix: 0.25,
        ca: 0.0013,
        vignette: 0.3,
        grain: 0.02,
        sharpen: 0.3,
        lookPower: 1.18,
        lookSat: 1.22,
      },
      v = !1;
    try {
      v = !!n.extensions.has("EXT_color_buffer_float");
    } catch {
      v = !1;
    }
    let y = {
        scene: p(c, f),
        motion: p(c, f),
        ldr: p(u, f),
        depthHalf: v ? p(us, h, { format: Jc }) : p(c, h),
        aoA: p(u, h),
        aoB: p(u, h),
        volA: p(c, h),
        volB: p(c, h),
        down: [],
        up: [],
        streakA: p(c, f),
        streakB: p(c, f),
        adapt: [p(c, h), p(c, h)],
        dirt: p(u, f),
        depthCopy: null,
      },
      b = 6;
    for (let me = 0; me < b; me++) y.down.push(p(c, f));
    for (let me = 0; me < b - 1; me++) y.up.push(p(c, f));
    (y.adapt[0].setSize(1, 1), y.adapt[1].setSize(1, 1), y.dirt.setSize(512, 288));
    let g = 0,
      E = 0,
      M = !1,
      _ = { w: 4, h: 4, hw: 2, hh: 2 },
      T = {
        tAdapt: { value: null },
        uExposure: { value: 1 },
        uKey: { value: x.key },
        uMinE: { value: x.minExposure },
        uMaxE: { value: x.maxExposure },
        uAuto: { value: 1 },
      },
      w = a("depthcopy", G9, { tDepth: { value: null } }, { depthTest: !0, depthWrite: !0, depthFunc: Xc, colorWrite: !1 }),
      S = a("depthhalf", q9, { tDepth: { value: null }, uNear: { value: 0.08 }, uFar: { value: 900 } }),
      R = a(
        "ao",
        X9,
        {
          tDepthHalf: { value: y.depthHalf.texture },
          uTanHalf: { value: new We() },
          uTexel: { value: new We() },
          uRadius: { value: x.aoRadius },
          uIntensity: { value: x.aoIntensity },
          uAspect: { value: 1 },
        },
        { defines: { AO_TAPS: 12 } },
      ),
      z = a(
        "vol",
        Y9,
        {
          tDepthHalf: { value: y.depthHalf.texture },
          tShadow: { value: null },
          uShadowMatrix: { value: new Je() },
          uCamWorld: { value: new Je() },
          uCamPos: { value: new K() },
          uSunRad: { value: new K() },
          uAmb: { value: new K() },
          uTanHalf: { value: new We() },
          uHasShadow: { value: 0 },
          uMaxDist: { value: x.volMaxDist },
          uSigma: { value: x.volSigma },
          uFarZ: { value: 900 },
          uFarHaze: { value: x.volFarHaze },
          uFlicker: { value: 0 },
          uHzC: { value: [0, 1, 2, 3].map(() => new V4h(0, 0, 0, 1)) },
          uHzH: { value: [0, 1, 2, 3].map(() => new V4h(-1, -1, -1, 0)) },
          uHzD: { value: new V4h(0, 0, 0, 0) },
          uGroundY: { value: 0 },
          uHazeH: { value: 0 },
          uFogFar: { value: 0 },
          uSkyOn: { value: 0 },
          uSkyYaw: { value: 0 },
          uSkyGain: { value: 1 },
          uSkyHaze: { value: new K(0.7, 0.73, 0.8) },
          tSkyH: { value: null },
          ...m(),
        },
        { defines: { VOL_STEPS: 16 } },
      ),
      I = a(
        "blur-ao",
        QM,
        { tSrc: { value: null }, tDepthHalf: { value: y.depthHalf.texture }, uDir: { value: new We() } },
        { defines: { BLUR_TOL: "0.04" } },
      ),
      L = a(
        "blur-vol",
        QM,
        { tSrc: { value: null }, tDepthHalf: { value: y.depthHalf.texture }, uDir: { value: new We() } },
        { defines: { BLUR_TOL: "0.30" } },
      ),
      U = a("composite", $9, {
        tColor: { value: null },
        tDepth: { value: null },
        tDepthHalf: { value: y.depthHalf.texture },
        tAO: { value: y.aoA.texture },
        tVol: { value: y.volA.texture },
        uHalfRes: { value: new We() },
        uNear: { value: 0.08 },
        uFar: { value: 900 },
        uAoOn: { value: 1 },
        uVolOn: { value: 1 },
        uAoStrength: { value: x.aoStrength },
        ...T,
      }),
      k = a("motion", Z9, {
        tColor: { value: y.scene.texture },
        tDepth: { value: null },
        uInvViewProj: { value: new Je() },
        uPrevViewProj: { value: new Je() },
        uShutter: { value: 0.5 },
        uRes: { value: new We() },
      }),
      C = a("down", j9, { tSrc: { value: null }, uTexel: { value: new We() }, uFirst: { value: 0 } }),
      A = a("up", K9, { tLow: { value: null }, tHigh: { value: null }, uTexel: { value: new We() }, uMix: { value: x.bloomMix } }),
      F = a("streak", J9, { tSrc: { value: null }, uDir: { value: new We() }, uThreshold: { value: 0 }, ...T }),
      H = a("adapt", Q9, {
        tPrev: { value: null },
        tLum: { value: null },
        tDepth: { value: null },
        uSunUv: { value: new We(0.5, 0.5) },
        uSunOn: { value: 0 },
        uRate: { value: 1 },
        uVisRate: { value: 1 },
        uAspect: { value: 1 },
      }),
      N = a("dirt", ek, { tNoise: { value: t }, uAspect: { value: 16 / 9 } }),
      Z = a(
        "grade",
        tk,
        {
          tScene: { value: null },
          tBloom: { value: y.up[0].texture },
          tBlur: { value: y.down[1].texture },
          tStreak: { value: y.streakB.texture },
          tDirt: { value: y.dirt.texture },
          ...T,
          uSunCol: { value: Z0.color.clone() },
          uSunUv: { value: new We(0.5, 0.5) },
          uTime: { value: 0 },
          uAspect: { value: 1 },
          uBloom: { value: x.bloom },
          uDirt: { value: x.dirt },
          uStreak: { value: x.streak },
          uFlare: { value: x.flare },
          uCA: { value: x.ca },
          uVignette: { value: x.vignette },
          uDamage: { value: 0 },
          uLowHealth: { value: 0 },
          uAds: { value: 0 },
          uFlash: { value: 0 },
          uFade: { value: 0 },
          uSaturation: { value: 1 },
          uSunOn: { value: 0 },
          uThunder: { value: 0 },
          uAgxMix: { value: x.agxMix },
        },
        { defines: { LOOK_POWER: x.lookPower.toFixed(3), LOOK_SAT: x.lookSat.toFixed(3) } },
      ),
      Q = a("final", nk, {
        tSrc: { value: y.ldr.texture },
        uTexel: { value: new We() },
        uTime: { value: 0 },
        uGrain: { value: x.grain },
        uSharpen: { value: x.sharpen },
        uFxaa: { value: 1 },
      }),
      W = new Je(),
      J = new Je(),
      G = new Je(),
      te = new K(),
      oe = new K(),
      ee = !1;
    function le() {
      let me = Math.max(6, d().volSteps | 0),
        ge = d().name === "test" || d().name === "low" ? 8 : d().name === "ultra" ? 16 : 12;
      (z.defines.VOL_STEPS !== me && ((z.defines.VOL_STEPS = me), (z.needsUpdate = !0)),
        R.defines.AO_TAPS !== ge && ((R.defines.AO_TAPS = ge), (R.needsUpdate = !0)));
    }
    function xe(me, ge) {
      if (
        ((me = Math.max(8, me | 0)),
        (ge = Math.max(8, ge | 0)),
        (_.w = me),
        (_.h = ge),
        (_.hw = Math.max(4, Math.ceil(me / 2))),
        (_.hh = Math.max(4, Math.ceil(ge / 2))),
        y.scene.setSize(me, ge),
        y.motion.setSize(me, ge),
        y.ldr.setSize(me, ge),
        y.depthCopy)
      ) {
        y.depthCopy.setSize(me, ge);
        let D = y.depthCopy.depthTexture.image;
        (D.width !== me || D.height !== ge) && ((D.width = me), (D.height = ge), (y.depthCopy.depthTexture.needsUpdate = !0));
      }
      for (let D of [y.depthHalf, y.aoA, y.aoB, y.volA, y.volB]) D.setSize(_.hw, _.hh);
      let ce = _.hw,
        P = _.hh;
      for (let D = 0; D < b; D++)
        (y.down[D].setSize(ce, P), D < b - 1 && y.up[D].setSize(ce, P), (ce = Math.max(2, ce >> 1)), (P = Math.max(2, P >> 1)));
      (y.streakA.setSize(y.down[2].width, y.down[2].height), y.streakB.setSize(y.down[2].width, y.down[2].height), (ee = !1), le());
    }
    function j() {
      if (!y.depthCopy) {
        let me = new Xr(_.w, _.h);
        ((me.type = oo),
          (me.minFilter = me.magFilter = h),
          (y.depthCopy = new Zn(_.w, _.h, {
            type: u,
            format: $0,
            minFilter: h,
            magFilter: h,
            depthBuffer: !0,
            stencilBuffer: !1,
            depthTexture: me,
            generateMipmaps: !1,
          })),
          n.setRenderTarget(y.depthCopy),
          n.setClearColor(0, 1),
          n.clear(!0, !0, !1),
          n.setRenderTarget(null));
      }
      return y.depthCopy.depthTexture;
    }
    function O(me) {
      y.depthCopy && ((w.uniforms.tDepth.value = me), l(w, y.depthCopy));
    }
    function q({ hdr: me, camera: ge, sun: ce, dt: P, post: D, exposure: B, time: X, fast: re, thunder: Y }) {
      let he = d(),
        V = ge.projectionMatrix.elements,
        ne = 1 / V[0],
        ye = 1 / V[5],
        Te = ne / ye,
        Re = me.depthTexture;
      ((T.tAdapt.value = y.adapt[g].texture),
        (T.uExposure.value = B),
        (T.uAuto.value = fe.autoExposure ? 1 : 0),
        (T.uKey.value = x.key),
        (T.uMinE.value = x.minExposure),
        (T.uMaxE.value = x.maxExposure),
        M || ((N.uniforms.uAspect.value = 16 / 9), l(N, y.dirt), (M = !0)),
        (S.uniforms.tDepth.value = Re),
        (S.uniforms.uNear.value = ge.near),
        (S.uniforms.uFar.value = ge.far),
        l(S, y.depthHalf));
      let Ue = 1 / _.hw,
        Ve = 1 / _.hh,
        ze = !!he.ao;
      ze &&
        (R.uniforms.uTanHalf.value.set(ne, ye),
        R.uniforms.uTexel.value.set(Ue, Ve),
        (R.uniforms.uAspect.value = Te),
        l(R, y.aoA),
        (I.uniforms.tSrc.value = y.aoA.texture),
        I.uniforms.uDir.value.set(Ue, 0),
        l(I, y.aoB),
        (I.uniforms.tSrc.value = y.aoB.texture),
        I.uniforms.uDir.value.set(0, Ve),
        l(I, y.aoA));
      let Ge = (he.volSteps | 0) > 0;
      if (Ge) {
        let Oe = z.uniforms;
        // team world: interior air boxes. level.hazeBoxes (campus/hifi/index.js: the camera's module's yawed hall boxes and/or its
        // nearest interior boxes, up to 4) else interiorBoxes[0] alone (older levels). An item is { min, max, fog? } (axis aligned)
        // or { c: [x, y, z], h: [hx, hy, hz], yaw, fog? }; per-box `fog` (hifi/hotspots.js interiorFog) = extinction x fog (-1 = clear)
        {
          const lv = e.level, hz = lv && (lv.hazeBoxes || (lv.interiorBoxes && lv.interiorBoxes[0] ? [lv.interiorBoxes[0]] : null)), C = Oe.uHzC.value, H = Oe.uHzH.value, D = Oe.uHzD.value;
          for (let k = 0; k < 4; k++) {
            const q = hz && hz[k], dv = q ? (q.fog != null ? q.fog - 1 : x.volInteriorDust) : 0;
            if (!q) { H[k].set(-1, -1, -1, 0); C[k].w = 1; }
            else if (q.min) { C[k].set((q.min.x + q.max.x) / 2, (q.min.y + q.max.y) / 2, (q.min.z + q.max.z) / 2, 1); H[k].set((q.max.x - q.min.x) / 2, (q.max.y - q.min.y) / 2, (q.max.z - q.min.z) / 2, 0); }
            else { const cy = Math.cos(q.yaw || 0), sy = Math.sin(q.yaw || 0); C[k].set(q.c[0], q.c[1], q.c[2], cy); H[k].set(q.h[0], q.h[1], q.h[2], sy); }
            k === 0 ? (D.x = dv) : k === 1 ? (D.y = dv) : k === 2 ? (D.z = dv) : (D.w = dv);
          }
        }
        let $e = ce.shadow && ce.shadow.map ? ce.shadow.map.texture : null;
        ((Oe.tShadow.value = $e),
          (Oe.uHasShadow.value = $e ? 1 : 0),
          $e && Oe.uShadowMatrix.value.copy(ce.shadow.matrix),
          Oe.uCamWorld.value.copy(ge.matrixWorld),
          Oe.uCamPos.value.setFromMatrixPosition(ge.matrixWorld),
          Oe.uTanHalf.value.set(ne, ye),
          (Oe.uFarZ.value = ge.far),
          (Oe.uFarHaze.value = x.volFarHaze)); // per frame: the extended campus map thins the far haze with camera height
        // big-map atmosphere (campus/hifi sets these; Saltline levels leave them unset = original behaviour)
        Oe.uGroundY.value = x.volGroundY || 0;
        Oe.uHazeH.value = x.volHazeH || 0;
        Oe.uFogFar.value = x.volFogFar ? ge.far : 0;
        let Sk = x.volSky;
        Oe.uSkyOn.value = Sk && Sk.tex ? 1 : 0;
        Sk && Sk.tex && ((Oe.tSkyH.value = Sk.tex), (Oe.uSkyYaw.value = Sk.yaw), (Oe.uSkyGain.value = Sk.gain), Oe.uSkyHaze.value.set(Sk.haze.r, Sk.haze.g, Sk.haze.b));
        let Ke = ce.intensity * x.volSunScale;
        Oe.uSunRad.value.set(ce.color.r * Ke, ce.color.g * Ke, ce.color.b * Ke);
        let Bt = x.volAmbient * (1 + Y * 1.5);
        (Oe.uAmb.value.set(T0.fog.r * Bt, T0.fog.g * Bt, T0.fog.b * Bt),
          l(z, y.volA),
          (L.uniforms.tSrc.value = y.volA.texture),
          L.uniforms.uDir.value.set(Ue, 0),
          l(L, y.volB),
          (L.uniforms.tSrc.value = y.volB.texture),
          L.uniforms.uDir.value.set(0, Ve),
          l(L, y.volA));
      }
      {
        let Oe = U.uniforms;
        ((Oe.tColor.value = me.texture),
          (Oe.tDepth.value = Re),
          Oe.uHalfRes.value.set(_.hw, _.hh),
          (Oe.uNear.value = ge.near),
          (Oe.uFar.value = ge.far),
          (Oe.uAoOn.value = ze ? 1 : 0),
          (Oe.uVolOn.value = Ge ? 1 : 0),
          l(U, y.scene));
      }
      let _e = y.scene.texture;
      if ((W.multiplyMatrices(ge.projectionMatrix, ge.matrixWorldInverse), he.motionBlur && ee && P > 0)) {
        let Oe = k.uniforms;
        ((Oe.tDepth.value = Re),
          Oe.uInvViewProj.value.copy(G.copy(W).invert()),
          Oe.uPrevViewProj.value.copy(J),
          (Oe.uShutter.value = Math.min(0.5, 1 / 190 / Math.max(P, 0.001)) * (1 - 0.85 * ue(D.ads || 0))),
          Oe.uRes.value.set(_.w, _.h),
          l(k, y.motion),
          (_e = y.motion.texture));
      }
      if ((J.copy(W), (ee = !0), he.bloom)) {
        let Oe = _e,
          mt = _.w,
          $e = _.h;
        for (let Gt = 0; Gt < b; Gt++)
          ((C.uniforms.tSrc.value = Oe),
            C.uniforms.uTexel.value.set(1 / mt, 1 / $e),
            (C.uniforms.uFirst.value = Gt === 0 ? 1 : 0),
            l(C, y.down[Gt]),
            (Oe = y.down[Gt].texture),
            (mt = y.down[Gt].width),
            ($e = y.down[Gt].height));
        let Ke = y.down[b - 1];
        for (let Gt = b - 2; Gt >= 0; Gt--)
          ((A.uniforms.tLow.value = Ke.texture),
            (A.uniforms.tHigh.value = y.down[Gt].texture),
            A.uniforms.uTexel.value.set(1 / Ke.width, 1 / Ke.height),
            l(A, y.up[Gt]),
            (Ke = y.up[Gt]));
        let Bt = 1 / y.streakA.width;
        ((F.uniforms.tSrc.value = y.down[2].texture),
          F.uniforms.uDir.value.set(Bt * 1.5, 0),
          (F.uniforms.uThreshold.value = x.streakThreshold),
          l(F, y.streakA),
          (F.uniforms.tSrc.value = y.streakA.texture),
          F.uniforms.uDir.value.set(Bt * 5, 0),
          (F.uniforms.uThreshold.value = 0),
          l(F, y.streakB));
      }
      (te.copy(Z0.dir).multiplyScalar(500).add(oe.setFromMatrixPosition(ge.matrixWorld)).project(ge), ge.getWorldDirection(oe));
      let Ne = oe.dot(Z0.dir) > 0.05,
        ke = Math.max(Math.abs(te.x), Math.abs(te.y)),
        je = Ne ? 1 - Math.min(1, Math.max(0, (ke - 1) / 0.3)) : 0,
        Ze = te.x * 0.5 + 0.5,
        qe = te.y * 0.5 + 0.5;
      {
        let Oe = H.uniforms,
          mt = y.adapt[g],
          $e = y.adapt[1 - g];
        ((Oe.tPrev.value = mt.texture),
          (Oe.tLum.value = he.bloom ? y.down[b - 1].texture : _e),
          (Oe.tDepth.value = Re),
          Oe.uSunUv.value.set(Ze, qe),
          (Oe.uSunOn.value = je),
          (Oe.uAspect.value = Te));
        let Ke = E < 2 || re;
        ((Oe.uRate.value = Ke ? (E < 2 ? 1 : 0.6) : 1 - Math.exp(-P / x.adaptTau)),
          (Oe.uVisRate.value = Ke ? 1 : 1 - Math.exp(-P / 0.12)),
          l(H, $e),
          (g = 1 - g),
          E++);
      }
      {
        let Oe = Z.uniforms;
        ((Oe.tScene.value = _e),
          (T.tAdapt.value = y.adapt[g].texture),
          Oe.uSunUv.value.set(Ze, qe),
          (Oe.uSunOn.value = je),
          (Oe.uAspect.value = Te),
          (Oe.uTime.value = X),
          (Oe.uBloom.value = he.bloom ? x.bloom : 0),
          (Oe.uDirt.value = he.bloom ? x.dirt : 0),
          (Oe.uStreak.value = he.bloom ? x.streak : 0),
          (Oe.uFlare.value = x.flare),
          (Oe.uAgxMix.value = x.agxMix),
          (Oe.uCA.value = x.ca),
          (Oe.uVignette.value = x.vignette),
          (Oe.uDamage.value = ue(D.damage)),
          (Oe.uLowHealth.value = ue(D.lowHealth)),
          (Oe.uAds.value = ue(D.ads)),
          (Oe.uFlash.value = ue(D.flash)),
          (Oe.uFade.value = ue(D.fade)),
          (Oe.uSaturation.value = Number.isFinite(D.saturation) ? D.saturation : 1),
          l(Z, y.ldr));
      }
      {
        let Oe = Q.uniforms;
        (Oe.uTexel.value.set(1 / _.w, 1 / _.h),
          (Oe.uTime.value = X),
          (Oe.uGrain.value = x.grain),
          (Oe.uSharpen.value = x.sharpen),
          l(Q, null));
      }
    }
    let ue = (me) => (me > 0 ? (me < 1 ? me : 1) : 0);
    function de() {
      for (let ge of r) ge.dispose();
      let me = [
        y.scene,
        y.motion,
        y.ldr,
        y.depthHalf,
        y.aoA,
        y.aoB,
        y.volA,
        y.volB,
        y.streakA,
        y.streakB,
        y.dirt,
        ...y.down,
        ...y.up,
        ...y.adapt,
      ];
      y.depthCopy && me.push(y.depthCopy);
      for (let ge of me) ge.dispose();
    }
    let $ = new Uint16Array(4);
    function se() {
      try {
        n.readRenderTargetPixels(y.adapt[g], 0, 0, 1, 1, $);
        let me = Ic.fromHalfFloat($[0]),
          ge = Math.min(x.maxExposure, Math.max(x.minExposure, Math.pow(x.key / Math.max(me, 1e-4), 0.85)));
        return { lum: +me.toFixed(4), auto: +ge.toFixed(3), sunVis: +Ic.fromHalfFloat($[1]).toFixed(2) };
      } catch {
        return null;
      }
    }
    let fe = {
      readAdapt: se,
      run: q,
      resize: xe,
      copyDepth: O,
      ensureDepthCopy: j,
      applyQuality: le,
      dispose: de,
      materials: r,
      rt: y,
      size: _,
      TUNE: x,
      autoExposure: !0,
      pass: l,
      quad: s,
      fsCam: o,
    };
    return fe;
  }
  export var n_ = 2,
    i_ = 1;
  export async function ov(n) {
    let e = n.params || {},
      t = document.getElementById("view"),
      i = new Qp({ canvas: t, antialias: !1, powerPreference: "high-performance", alpha: !1, depth: !0, stencil: !1 });
    if (!n.quality) {
      let gl0 = i.getContext(),
        dbg0 = gl0 && gl0.getExtension("WEBGL_debug_renderer_info"),
        rStr = gl0 ? String(dbg0 ? gl0.getParameter(dbg0.UNMASKED_RENDERER_WEBGL) : gl0.getParameter(gl0.RENDERER)) : "",
        tier0 = detectDefaultQuality({
          rendererString: rStr,
          userAgent: typeof navigator != "undefined" ? navigator.userAgent : "",
          maxTouchPoints: typeof navigator != "undefined" ? navigator.maxTouchPoints || 0 : 0,
          width: (t && t.clientWidth) || window.innerWidth || 1440,
          height: (t && t.clientHeight) || window.innerHeight || 900,
          deviceMemory: typeof navigator != "undefined" ? navigator.deviceMemory : void 0,
        });
      n.quality = { ...(jr[tier0] || jr.medium) };
    }
    ((i.outputColorSpace = In),
      (i.toneMapping = Cs),
      (i.toneMappingExposure = 1),
      (i.shadowMap.enabled = !0),
      (i.shadowMap.type = Bf),
      (i.shadowMap.autoUpdate = !1),
      (i.autoClear = !1),
      (i.info.autoReset = !1),
      i.setClearColor(0, 1));
    let s = i.getContext(),
      o = { post: !1, shadow: !1, sky: !1, other: 0 };
    i.debug.onShaderError = (G, te, oe, ee) => {
      let le = "",
        xe = "";
      try {
        ((le = G.getShaderSource(ee) || ""),
          (xe = (G.getShaderInfoLog(ee) || "") + " " + (G.getShaderInfoLog(oe) || "") + " " + (G.getProgramInfoLog(te) || "")));
      } catch {}
      let j = "material";
      (le.includes(iv)
        ? ((o.post = !0), (j = "post pass " + (le.match(/SALTLINE_POST (\S+)/) || [])[1]))
        : le.includes("SALTLINE_SKY")
          ? ((o.sky = !0), (j = "sky"))
          : le.includes(JM)
            ? ((o.shadow = !0), (j = "material (soft shadow chunk active)"))
            : o.other++,
        console.error(`[render] shader error in ${j}: ${xe.trim().slice(0, 700)}`));
    };
    let r = new mr(),
      a = new zn(zi.fov, 16 / 9, 0.08, 900);
    (a.layers.set(Ia), (a.rotation.order = "YXZ"), r.add(a));
    let l = new zn(zi.viewFov, 16 / 9, 0.01, 10);
    l.layers.set(Ro);
    let c = qM(),
      u = XM(c);
    r.add(u.mesh);
    let f = new Il(Z0.color, Z0.intensity);
    ((f.name = "sun"), (f.castShadow = !0));
    let h = ZM(f, new K(-41, -0.2, -33), new K(37, 32, 31), new K(-41, -3, -64), new K(72, 36, 34)),
      p = () => Math.min(n.quality.shadow || 2048, i.capabilities.maxTextureSize);
    (e.level !== "harbour" &&
      ((h = ZM(f, new K(-40, -2, -40), new K(40, 44, 40), new K(-40, -2, -40), new K(40, 44, 40))),
      (f.shadow.camera.near = 1),
      (f.shadow.camera.far = 420),
      (h.depth = 419),
      f.shadow.camera.updateProjectionMatrix()),
      f.shadow.mapSize.set(p(), p()),
      (f.shadow.bias = -12e-5),
      (f.shadow.normalBias = 0.02),
      (f.shadow.radius = 1),
      (f.shadow.autoUpdate = !0),
      r.add(f, f.target),
      f.layers.enable(Ro));
    let d = !1;
    try {
      d = jM(h, { taps: n.quality.name === "low" ? 10 : 16, searchTaps: 8 });
    } catch (G) {
      console.warn("[render] soft shadows unavailable: " + G);
    }
    let m = 6,
      x = [];
    for (let G = 0; G < m; G++) {
      let te = new Aa(16777215, 0, 12, 2);
      ((te.userData = { busy: !1, ttl: 0, dur: 0, peak: 0, persistent: !1 }), te.layers.enable(Ro), r.add(te), x.push(te));
    }
    let v = {
        flash(G, te = 16763008, oe = 30, ee = 10, le = 0.06) {
          let xe =
            x.find((j) => !j.userData.busy) || x.filter((j) => !j.userData.persistent).sort((j, O) => j.userData.ttl - O.userData.ttl)[0];
          xe &&
            (xe.position.copy(G),
            xe.color.set(te),
            (xe.distance = ee),
            (xe.intensity = oe),
            Object.assign(xe.userData, { busy: !0, ttl: le, dur: le, peak: oe, persistent: !1 }));
        },
        acquire() {
          let G = x.find((te) => !te.userData.busy);
          return G
            ? ((G.userData.busy = !0),
              (G.userData.persistent = !0),
              (G.intensity = 0),
              {
                light: G,
                release() {
                  ((G.userData.busy = !1), (G.userData.persistent = !1), (G.intensity = 0));
                },
              })
            : null;
        },
        update(G) {
          for (let te of x) {
            let oe = te.userData;
            oe.busy &&
              !oe.persistent &&
              ((oe.ttl -= G), oe.ttl <= 0 ? ((oe.busy = !1), (te.intensity = 0)) : (te.intensity = oe.peak * (oe.ttl / oe.dur)));
          }
        },
      },
      y = null;
    try {
      ((y = YM(i, u)), (r.environment = y.texture), (r.environmentIntensity = n_));
    } catch (G) {
      console.error("[render] environment capture failed: " + ((G && G.stack) || G));
    }
    let b = new Xr(4, 4);
    ((b.type = oo), (b.minFilter = b.magFilter = Dn));
    let g = new Zn(4, 4, {
        type: ro,
        format: $0,
        minFilter: x0,
        magFilter: x0,
        depthBuffer: !0,
        stencilBuffer: !1,
        depthTexture: b,
        samples: n.quality.msaa | 0,
        generateMipmaps: !1,
      }),
      E = null,
      M = e.post !== "0";
    if (
      (e.ao === "0" && (n.quality.ao = !1),
      e.vol === "0" && (n.quality.volSteps = 0),
      e.bloom === "0" && (n.quality.bloom = !1),
      e.mb === "1" && (n.quality.motionBlur = !0),
      M)
    )
      try {
        E = t_(i, n, { noiseTex: c });
      } catch (G) {
        ((M = !1), console.error("[render] post chain failed to initialise, using forward fallback: " + ((G && G.stack) || G)));
      }
    let _ = !!(e.shot || e.show),
      T = !1,
      w = { t: 99, power: 0, value: 0 };
    n.events &&
      n.events.on &&
      n.events.on("thunder", (G) => {
        ((w.t = 0), (w.power = Math.min(1, (G && G.intensity) || 0.6)));
        let te = Math.PI * (0.55 + Math.random() * 0.9);
        u.material.uniforms.uFlashDir.value
          .set(Math.cos(te), 0.35 + Math.random() * 0.3, Math.sin(te) * (Math.random() < 0.5 ? -1 : 1))
          .normalize();
      });
    let S = { scale: 1, enabled: !(e.shot || e.show || e.dynres === "0"), acc: 0, n: 0, settle: 3.5, upWait: 4, upDelay: 4, floorHits: 0 };
    let qGate = null;
    function R(G) {
      if (!S.enabled || !M || G > 1500) return;
      if (((S.settle -= G / 1e3), (S.upWait -= G / 1e3), S.settle > 0)) {
        ((S.acc = 0), (S.n = 0));
        return;
      }
      if (((S.acc += G), S.n++, S.n < 45 && S.acc < 900)) return;
      let te = S.acc / S.n;
      ((S.acc = 0), (S.n = 0));
      let activeTier = ((qGate && qGate.getPending()) || n.quality).name;
      let step = stepAutoQuality(S, te, activeTier);
      if (step.droppedTo) {
        let ee = step.droppedTo;
        console.log("[render] frame time " + te.toFixed(0) + " ms at minimum scale: dropping quality to " + ee);
        try {
          (Q.setQuality({ ...jr[ee] }), Q.resize(), n.events.emit("quality:auto", { name: ee }));
        } catch {}
        return;
      }
      step.scaleChanged && Q.resize();
    }
    let z = [],
      I = {},
      L = (G, te) => {
        I[G] || ((I[G] = 1), console.error(te));
      },
      U = { calls: 0, tris: 0 },
      k = 0,
      C = 0;
    function A() {
      (a.updateMatrixWorld(!0),
        (l.matrixAutoUpdate = !1),
        (l.matrixWorldAutoUpdate = !1),
        l.matrixWorld.copy(a.matrixWorld),
        l.matrixWorldInverse.copy(l.matrixWorld).invert());
    }
    function F() {
      (i.toneMapping !== Of && (i.toneMapping = Of),
        (i.toneMappingExposure = 0.6 * Q.exposure * (1 - Math.min(1, Math.max(0, Q.post.fade)))),
        i.setRenderTarget(null),
        i.clear(),
        (i.shadowMap.needsUpdate = !0),
        i.render(r, a),
        i.clearDepth(),
        i.render(r, l));
    }
    let H = new Il(new Qe(0.78, 0.86, 1), 0.9);
    ((H.name = "viewmodel-key"),
      (H.castShadow = !1),
      H.layers.set(Ro),
      H.position.set(-0.55, 0.75, 0.6),
      H.target.position.set(0.1, -0.1, -0.4),
      a.add(H, H.target));
    let N = () => {
      let G = Q.interiorEnv && n.level && n.level.interiorBoxes && n.level.interiorBoxes[0];
      return !!(
        G &&
        G.min &&
        a.position.x > G.min.x &&
        a.position.x < G.max.x &&
        a.position.z > G.min.z &&
        a.position.z < G.max.z &&
        a.position.y < G.max.y
      );
    };
    function Z(G) {
      (i.toneMapping !== Cs && (i.toneMapping = Cs),
        (i.toneMappingExposure = 1),
        i.setRenderTarget(g),
        i.clear(!0, !0, !1),
        (n.quality.name === "ultra" || e.shot || (k & 1) === 0 || !f.shadow.map) && (i.shadowMap.needsUpdate = !0),
        i.render(r, a),
        T && (E.copyDepth(b), i.setRenderTarget(g)),
        s.depthRange(0, 0.05));
      let te = r.environmentIntensity,
        oe = r.environment;
      H.intensity = (Q.viewKey == null ? 0.9 : Q.viewKey) * (N() ? 0.55 : 1);
      let ee = Q.interiorEnv && n.level && n.level.interiorBoxes && n.level.interiorBoxes[0],
        le = !!(
          ee &&
          ee.min &&
          a.position.x > ee.min.x &&
          a.position.x < ee.max.x &&
          a.position.z > ee.min.z &&
          a.position.z < ee.max.z &&
          a.position.y < ee.max.y
        );
      (le && (r.environment = Q.interiorEnv), (r.environmentIntensity = te * (le ? i_ / n_ : 1) * (Q.viewFill || 1.1)));
      try {
        i.render(r, l);
      } finally {
        (s.depthRange(0, 1), (r.environmentIntensity = te), (r.environment = oe));
      }
      if (
        (E.run({
          hdr: g,
          camera: a,
          sun: f,
          dt: G,
          post: Q.post,
          exposure: Q.exposure,
          time: n.time ? n.time.t : k / 60,
          fast: _,
          thunder: w.value,
        }),
        i.setRenderTarget(null),
        o.post)
      )
        throw new Error("a post shader failed to compile");
    }
    let Q = {
        renderer: i,
        scene: r,
        camera: a,
        viewCamera: l,
        sun: f,
        sky: u.mesh,
        sunDir: Z0.dir.clone(),
        lightPool: v,
        post: { damage: 0, lowHealth: 0, ads: 0, flash: 0, fade: 0, saturation: 1, focusDist: 0, shake: 0, wet: 1 },
        exposure: 1,
        env: y ? y.texture : null,
        interiorEnv: null,
        resolution: new We(4, 4),
        depthTextureIsLive: !1,
        tune: E ? E.TUNE : {},
        get advanced() {
          return M;
        },
        get autoExposure() {
          return E ? E.autoExposure : !1;
        },
        set autoExposure(G) {
          E && (E.autoExposure = !!G);
        },
        get depthTexture() {
          if (!E) return null;
          T = !0;
          try {
            return E.ensureDepthCopy();
          } catch {
            return null;
          }
        },
        addPrePass(G) {
          z.push(G);
        },
        renderWorld(G, te) {
          let oe = i.getRenderTarget(),
            ee = i.shadowMap.needsUpdate,
            le = i.toneMapping,
            xe = i.toneMappingExposure,
            j = G.layers.mask;
          (G.layers.disable(Ro), (i.shadowMap.needsUpdate = !1), (i.toneMapping = Cs), (i.toneMappingExposure = 1));
          try {
            (i.setRenderTarget(te), i.clear(), i.render(r, G));
          } finally {
            ((G.layers.mask = j),
              i.setRenderTarget(oe),
              (i.shadowMap.needsUpdate = ee),
              (i.toneMapping = le),
              (i.toneMappingExposure = xe));
          }
        },
        async onLevelReady() {
          i.shadowMap.needsUpdate = !0;
          // team world: per-step timings for the load timeline (window.__bootT.lr)
          const lr = (window.__bootT && (window.__bootT.lr = {})) || {}, t0 = performance.now();
          // team world (perf): the interior cube capture (~1 s on the hifi map) only matters inside the interior; when the camera
          // opens outside it (with a 30 m margin) it runs ~2.5 s after ready instead, and the interior-env programs are compiled
          // in parallel then. ?interior=sync restores the old order.
          const ib0 = n.level && n.level.interiorBoxes && n.level.interiorBoxes[0], cp0 = a.getWorldPosition(new K()),
            deferJ = !!ib0 && !/[?&]interior=sync/.test(location.search) && !(cp0.x > ib0.min.x - 30 && cp0.x < ib0.max.x + 30 && cp0.z > ib0.min.z - 30 && cp0.z < ib0.max.z + 30);
          if (deferJ)
            setTimeout(() => {
              const t2 = performance.now();
              Jlate(lr)
                .catch((G) => console.error("[render] interior probe failed: " + ((G && G.stack) || G)))
                .finally(() => (lr.probeLate = Math.round(performance.now() - t2)));
            }, 2500);
          try {
            deferJ || J();
          } catch (G) {
            console.error("[render] interior probe failed: " + ((G && G.stack) || G));
          }
          lr.probe = Math.round(performance.now() - t0);
          try {
            if ((M && i.setRenderTarget(g), await i.compileAsync(r, a), (lr.compile = Math.round(performance.now() - t0) - lr.probe), Q.interiorEnv && !deferJ)) {
              let G = r.environment;
              r.environment = Q.interiorEnv;
              const t1 = performance.now();
              try {
                i.compile(viewRigs(), l, r); // the weapon rigs only, as in Jlate
              } finally {
                r.environment = G;
                lr.interiorCompile = Math.round(performance.now() - t1);
              }
            }
          } catch {}
          (i.setRenderTarget(null), (S.settle = 3.5), (S.acc = 0), (S.n = 0));
        },
        setQuality(G, te) {
          return qGate.setQuality(G, te);
        },
        getPendingQuality() {
          return qGate.getPending();
        },
        flushPendingQuality() {
          return qGate.flush();
        },
        resize() {
          let G = Math.max(2, t.clientWidth || window.innerWidth),
            te = Math.max(2, t.clientHeight || window.innerHeight),
            oe = Math.min(window.devicePixelRatio || 1, 2),
            activeQ = (qGate && qGate.getPending()) || n.quality,
            ee = activeQ.scale || 1,
            buf = computeRenderBufferSize(G, te, oe, activeQ.name, M ? S.scale : 1, ee),
            O = buf.width,
            q = buf.height;
          if (M) {
            (i.setPixelRatio(oe), i.setSize(G, te, !1));
            (g.setSize(O, q),
              (b.image.width !== O || b.image.height !== q) && ((b.image.width = O), (b.image.height = q), (b.needsUpdate = !0)),
              E && E.resize(O, q),
              Q.resolution.set(O, q));
          } else (i.setPixelRatio(buf.effectiveScale * oe), i.setSize(G, te, !1), Q.resolution.set(O, q));
          ((a.aspect = l.aspect = G / te), a.updateProjectionMatrix(), l.updateProjectionMatrix());
        },
        frame(G) {
          let te = performance.now();
          (C && R(te - C), (C = te), k++, i.info.reset(), v.update(G));
          let oe = n.time ? n.time.t : k / 60;
          ((u.material.uniforms.uTime.value = oe),
            (w.t += G),
            (w.value = w.t < 0.9 ? w.power * Math.exp(-w.t * 5) * (0.55 + 0.45 * Math.sin(w.t * 47) * Math.sin(w.t * 13 + 1)) * 0.35 : 0),
            (u.material.uniforms.uFlash.value = Math.max(0, w.value)),
            A());
          for (let ee of z)
            try {
              ee(i, r, a);
            } catch (le) {
              L("pre", "[render] pre-pass threw: " + ((le && le.stack) || le));
            }
          if (M)
            try {
              Z(G);
            } catch (ee) {
              M = !1;
              try {
                (s.depthRange(0, 1), i.setRenderTarget(null));
              } catch {}
              (console.error("[render] advanced pipeline disabled, falling back to forward rendering: " + ((ee && ee.stack) || ee)),
                Q.resize());
            }
          (M || F(), (U = { calls: i.info.render.calls, tris: i.info.render.triangles }));
        },
        stats() {
          let G = i.info;
          return {
            calls: U.calls,
            tris: U.tris,
            geos: G.memory.geometries,
            tex: G.memory.textures,
            programs: G.programs ? G.programs.length : 0,
            res: [Q.resolution.x, Q.resolution.y],
            scale: S.scale,
            advanced: M,
            softShadows: d,
            adapt: E && e.shot ? E.readAdapt() : void 0,
          };
        },
      },
      W = null;
    function applyQualityNow(G) {
      n.quality = G;
      let te = p();
      f.shadow.mapSize.x !== te && (f.shadow.mapSize.set(te, te), f.shadow.map && (f.shadow.map.dispose(), (f.shadow.map = null)));
      let oe = G.msaa | 0;
      (g.samples !== oe && ((g.samples = oe), g.dispose()), E && E.applyQuality(), Q.resize());
    }
    qGate = createQualityGate({
      getQuality: () => n.quality,
      isPlaying: () => !!(n.game && n.game.state === "playing"),
      applyNow: applyQualityNow,
      onDeferred: () => Q.resize(),
      events: n.events,
    });
    function J() {
      let G = n.level && n.level.interiorBoxes;
      if (!G || !G.length) return;
      let te = G[0],
        oe = (te.min.x + te.max.x) / 2,
        ee = (te.min.z + te.max.z) / 2,
        le = te.min.y + Math.min(2.4, (te.max.y - te.min.y) * 0.4);
      if (!W) {
        let q = new Lc(256, { type: ro, generateMipmaps: !1 }); // team world: 256 = the sky PMREM's size, so the same program keys
        ((W = { cubeRT: q, cam: new Dc(0.15, 300, q), pmrem: new Pa(i), out: null }), W.cam.layers.set(Ia));
      }
      (W.cam.position.set(oe, le, ee), W.cam.updateMatrixWorld(!0));
      let xe = i.toneMapping;
      ((i.toneMapping = Cs), (u.material.uniforms.uEnv.value = 1), (i.shadowMap.needsUpdate = !0));
      try {
        W.cam.update(i, r);
      } finally {
        ((u.material.uniforms.uEnv.value = 0), (i.toneMapping = xe), i.setRenderTarget(null));
      }
      (W.out && W.out.dispose(), (W.out = W.pmrem.fromCubemap(W.cubeRT.texture)), (Q.interiorEnv = W.out.texture));
      (Q.interiorProbe.key = te.key ?? null), (Q.interiorProbe.at = [oe, ee].map(Math.round)); // team world: the box captured (hifi/index.js re-captures when it changes)
      let j = 0,
        O = new Set();
      (r.traverse((q) => {
        let ue = q.material ? (Array.isArray(q.material) ? q.material : [q.material]) : null;
        if (ue)
          for (let de of ue)
            !de ||
              O.has(de) ||
              !de.userData ||
              de.userData.interior !== !0 ||
              !("envMap" in de) ||
              (O.add(de),
              (de.envMap = Q.interiorEnv),
              de.userData.keepEnvIntensity || (de.envMapIntensity = i_),
              (de.needsUpdate = !0),
              j++);
      }),
        j && console.log(`[render] interior probe assigned to ${j} material(s)`));
    }
    // team world (perf): J() spread over frames for the deferred capture (onLevelReady, camera outside the interior): one cube
    // face per frame reusing the frame's shadow map, PMREM in its own frame, then the interior-env programs compile in parallel
    // and the materials switch only once they have linked, so play never sees a sync compile or a ~170 ms capture frame.
    // What the view camera draws, as the "scene" of compile(scene, l, r): the objects that hang off the world camera `a`
    // (hands.js adds every rig there). No lights: compile counts the lights of `r` and of this, and `a` is inside `r`, so
    // the view key light under `a` would be counted twice and the programs would be for a light count nothing renders with.
    function viewRigs() {
      return { traverse: (fn) => a.traverse(fn), traverseVisible() {} };
    }
    // team world (interiors): Jlate(lr, box) re-captures at another interior box (Q.recaptureInteriorProbe, driven by the
    // hifi loader when the nearest interior changes). A re-capture writes into the same PMREM target, so the texture every
    // interior material already holds just changes content: no material update, no new program, no scene traversal.
    async function Jlate(lr, box) {
      const G = n.level && n.level.interiorBoxes;
      if (!box && (!G || !G.length)) return;
      const te = box || G[0],
        T0w = performance.now(),
        nf = () => new Promise((q) => requestAnimationFrame(q));
      if (!W) {
        let q = new Lc(256, { type: ro, generateMipmaps: !1 }); // team world: 256 = the sky PMREM's size, so the same program keys
        ((W = { cubeRT: q, cam: new Dc(0.15, 300, q), pmrem: new Pa(i), out: null }), W.cam.layers.set(Ia));
      }
      const cc = W.cam;
      (cc.position.set((te.min.x + te.max.x) / 2, te.min.y + Math.min(2.4, (te.max.y - te.min.y) * 0.4), (te.min.z + te.max.z) / 2), cc.updateMatrixWorld(!0));
      cc.coordinateSystem !== i.coordinateSystem && ((cc.coordinateSystem = i.coordinateSystem), cc.updateCoordinateSystem());
      let worst = 0;
      for (let f = 0; f < 6; f++) {
        await nf();
        const t = performance.now(),
          xe = i.toneMapping,
          rt = i.getRenderTarget(),
          xr = i.xr.enabled,
          sn = i.shadowMap.needsUpdate;
        ((i.toneMapping = Cs), (u.material.uniforms.uEnv.value = 1), (i.xr.enabled = !1), (i.shadowMap.needsUpdate = !1));
        try {
          (i.setRenderTarget(W.cubeRT, f), i.render(r, cc.children[f]));
        } finally {
          ((u.material.uniforms.uEnv.value = 0), (i.toneMapping = xe), (i.xr.enabled = xr), (i.shadowMap.needsUpdate = sn), i.setRenderTarget(rt));
        }
        worst = Math.max(worst, performance.now() - t);
      }
      await nf();
      let t = performance.now();
      const old = W.out,
        reuse = !!(box && old && Q.interiorEnv === old.texture);
      ((W.cubeRT.texture.needsPMREMUpdate = !0), (W.out = W.pmrem.fromCubemap(W.cubeRT.texture, reuse ? old : null)), i.setRenderTarget(null));
      const env = W.out.texture;
      worst = Math.max(worst, performance.now() - t);
      if (reuse) {
        lr.worst = Math.round(worst);
        lr.ms = Math.round(performance.now() - T0w);
        return;
      }
      // programs for the interior env (material.envMap and scene.environment give the same program key). The view pass draws
      // the weapon rigs with it while the camera is inside, so only those are compiled: compile takes every object under the
      // scene it is given, whatever its layer, and the whole campus for the view camera's lights was ~100 programs that
      // nothing draws with, linked while the first seconds of play were running.
      const pe = r.environment;
      let pc = null;
      r.environment = env;
      try {
        (M && i.setRenderTarget(g), (pc = i.compileAsync(viewRigs(), l, r)));
      } finally {
        ((r.environment = pe), i.setRenderTarget(null));
      }
      try {
        await pc;
      } catch {}
      await nf();
      t = performance.now();
      Q.interiorEnv = env;
      (Q.interiorProbe.key = te.key ?? null), (Q.interiorProbe.at = [(te.min.x + te.max.x) / 2, (te.min.z + te.max.z) / 2].map(Math.round));
      let j = 0;
      const O = new Set();
      r.traverse((q) => {
        const ue = q.material ? (Array.isArray(q.material) ? q.material : [q.material]) : null;
        if (ue)
          for (const de of ue)
            !de ||
              O.has(de) ||
              !de.userData ||
              de.userData.interior !== !0 ||
              !("envMap" in de) ||
              (O.add(de), (de.envMap = env), de.userData.keepEnvIntensity || (de.envMapIntensity = i_), (de.needsUpdate = !0), j++);
      });
      old && old.dispose();
      lr.probeLateWorst = Math.round(Math.max(worst, performance.now() - t));
      j && console.log(`[render] interior probe assigned to ${j} material(s) (deferred)`);
    }
    // team world (interiors): amortised re-capture at `box` (one cube face per frame, then the PMREM in its own frame).
    // Resolves with { worst, ms } (worst = the longest single-frame slice), or null when one is already running or there is
    // no first capture yet. Q.interiorProbe = { n, busy, last, at, key } (at/key: the box last captured, first capture included).
    Q.interiorProbe = { n: 0, busy: !1, last: null, at: null, key: null };
    Q.recaptureInteriorProbe = async (box) => {
      const P = Q.interiorProbe;
      if (P.busy || !box || !box.min || !W || !W.out || Q.interiorEnv !== W.out.texture) return null;
      P.busy = !0;
      const st = {};
      try {
        await Jlate(st, box);
        P.n++;
        P.last = st;
        P.at = [(box.min.x + box.max.x) / 2, (box.min.z + box.max.z) / 2].map(Math.round);
        P.key = box.key ?? null;
      } catch (G) {
        console.warn("[render] interior probe re-capture failed", G);
      } finally {
        P.busy = !1;
      }
      return st;
    };
    ((Q.captureInteriorProbe = J), Q.resize(), window.addEventListener("resize", () => Q.resize()));
    try {
      let G = new L0({ color: 8421504 }),
        te = new ht(new R0(1, 1, 1), G);
      ((te.castShadow = te.receiveShadow = !0), te.position.set(0, 0.5, -3), r.add(te));
      let oe = () => {
        (A(), M ? Z(0.016) : F());
      };
      try {
        oe();
      } catch (ee) {
        M &&
          ((M = !1),
          console.error("[render] advanced pipeline failed its self test, using forward fallback: " + ((ee && ee.message) || ee)));
      }
      if (o.shadow && d) {
        (KM(),
          (d = !1),
          (o.shadow = !1),
          (i.shadowMap.type = lp),
          (f.shadow.radius = 2),
          G.dispose(),
          (te.material = new L0({ color: 8421505 })),
          console.warn("[render] soft shadow chunk rejected by the driver, using stock PCF"));
        try {
          oe();
        } catch {
          M = !1;
        }
      }
      if (
        (o.sky && console.error("[render] sky shader failed to compile"),
        r.remove(te),
        te.geometry.dispose(),
        G.dispose(),
        te.material.dispose(),
        !M)
      ) {
        try {
          (s.depthRange(0, 1), i.setRenderTarget(null));
        } catch {}
        Q.resize();
      }
      k = 0;
    } catch (G) {
      console.error("[render] self test threw: " + ((G && G.stack) || G));
    }
    return Q;
  }
  export function ik(n) {
    let e = new At();
    e.name = "render-showcase";
    let t = (f) => (e.add(f), f),
      i = new Gi(0.42, 48, 24);
    for (let f = 0; f < 2; f++)
      for (let h = 0; h < 7; h++) {
        let p = new L0({ color: f ? 12170408 : 8006172, roughness: 0.06 + h * 0.15, metalness: f ? 1 : 0 }),
          d = new ht(i, p);
        (d.position.set(-3.6 + h * 1.2, 0.42 + f * 1.05, f * -1.1), (d.castShadow = d.receiveShadow = !0), t(d));
      }
    let s = [
      ["paint_orange", -5.2, 1.4, 1.3, 1.2, 2.2],
      ["steel_worn", 4.6, 1, 0.9, 1, 1.6],
      ["paint_teal", 5.6, 0.6, 2.4, 0.9, 3.6],
      ["concrete", -2.2, 0.5, 0.5, 2.6, 3.2],
    ];
    for (let [f, h, p, d, m, x] of s) {
      let v = ns(Ei(p, d, m, 0.03, "bottom"), n.mats.get(f));
      (v.position.set(h, 0, x), (v.rotation.y = h * 0.2), t(v));
    }
    for (let f = 0; f < 5; f++) {
      let h = ns(Ei(0.5, 0.5, 0.5, 0.02, "bottom"), n.mats.get("wood_pallet"));
      (h.position.set(0.5 + f * 0.52, 0, 3.4 + (f % 2) * 0.04), t(h));
    }
    {
      let f = ns(Ei(0.5, 0.5, 0.5, 0.02, "bottom"), n.mats.get("wood_pallet"));
      (f.position.set(1.3, 0.5, 3.42), (f.rotation.y = 0.3), t(f));
    }
    let o = n.mats.get("concrete_dirty"),
      r = 9,
      a = 7.5,
      l = [
        [-14, -5.2],
        [-4.7, -1.6],
        [-1.1, 1.9],
        [2.4, 5.6],
        [6.3, 14],
      ];
    for (let [f, h] of l) {
      let p = ns(ot(0.4, a, h - f, "bottom"), o);
      (p.position.set(r, 0, (f + h) / 2), t(p));
    }
    {
      let f = ns(ot(0.4, 1.2, 28, "bottom"), o);
      (f.position.set(r, a, 0), t(f));
    }
    let c = [
      [-12, 0, -9, 6, 4, 0.3],
      [-12, 0, -3, 6, 4, 0.3],
      [-15, 0, -6, 0.3, 4, 6.3],
      [-12, 4, -6, 6.6, 0.3, 6.6],
    ];
    for (let [f, h, p, d, m, x] of c) {
      let v = ns(ot(d, m, x, "bottom"), n.mats.get("steel_dark"));
      (v.position.set(f, h, p), t(v));
    }
    {
      let f = new ht(ot(2.4, 0.06, 0.06), n.mats.emissive(16756832, 14));
      (f.position.set(-12, 3.6, -6), t(f));
    }
    {
      let f = new ht(new Gi(0.06, 12, 8), n.mats.emissive(16726560, 30));
      (f.position.set(4.6, 1.02, 1.6), t(f));
    }
    return (
      n.scene.add(e),
      {
        cam: [-8.5, 1.7, 4.2],
        target: [3, 1.5, 0.4],
        update: () => {
          let f = n.render.post,
            h = Math.round(n.camera.position.y * 1e3) % 10;
          ((f.damage = h === 1 ? 0.8 : 0),
            (f.lowHealth = h === 2 ? 0.85 : 0),
            (f.ads = h === 3 ? 1 : 0),
            (f.flash = h === 4 ? 0.35 : 0),
            (f.fade = h === 5 ? 0.5 : 0));
        },
      }
    );
  }
