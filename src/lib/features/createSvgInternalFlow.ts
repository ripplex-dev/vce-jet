import * as THREE from 'three'

const SAMPLE_COUNT = 256
const PATH_ROWS = 8

const PATH_CONFIGS = [
  { key: 'coldTopUpper', selectorKey: 'coldTopUpperSelector' },
  { key: 'coldTopLower', selectorKey: 'coldTopLowerSelector' },
  { key: 'coldBottomUpper', selectorKey: 'coldBottomUpperSelector' },
  { key: 'coldBottomLower', selectorKey: 'coldBottomLowerSelector' },
  { key: 'warmTopUpper', selectorKey: 'warmTopUpperSelector' },
  { key: 'warmTopLower', selectorKey: 'warmTopLowerSelector' },
  { key: 'warmBottomUpper', selectorKey: 'warmBottomUpperSelector' },
  { key: 'warmBottomLower', selectorKey: 'warmBottomLowerSelector' },
] as const

export type SvgInternalFlowPathKey = (typeof PATH_CONFIGS)[number]['key']

export type SvgInternalFlowPathOverride = {
  mirrorAxisY?: number
  mirrorY?: boolean
  selector?: string
  svgEl?: SVGSVGElement
  svgUrl?: string
}

export type SvgInternalFlowOptions = {
  axialTextureFrequency: number
  axialTextureStrength: number
  coldBase: string
  coldBottomLowerSelector: string
  coldBottomUpperSelector: string
  coldBrightness: number
  coldGlow: string
  coldGlowIntensity: number
  coldGlowWidth: number
  coldHighlight: string
  coldOpacity: number
  coldTopLowerSelector: string
  coldTopUpperSelector: string
  coreWidth: number
  edgeFadeStart: number
  flowBend: number
  flowSpeed: number
  height: number
  filamentStrength: number
  layerStrength: number
  tailFadeEnd: number
  tailFadeStart: number
  layerThickness: number
  microScaleX: number
  microScaleY: number
  microSpeed: number
  microTextureStrength: number
  pathOverrides?: Partial<Record<SvgInternalFlowPathKey, SvgInternalFlowPathOverride>>
  shimmer: number
  svgEl: SVGSVGElement | undefined
  svgUrl?: string
  viewboxH: number
  viewboxW: number
  wallSlowdown: number
  warmBase: string
  warmBottomLowerSelector: string
  warmBottomUpperSelector: string
  warmBrightness: number
  warmEnabled: boolean
  warmGlow: string
  warmGlowIntensity: number
  warmGlowWidth: number
  warmHighlight: string
  warmOpacity: number
  warmTopLowerSelector: string
  warmTopUpperSelector: string
  volumeFlowScale: number
  volumeStrength: number
  volumeTextureStrength: number
  width: number
  worldUnitsPerViewboxX?: number
  worldUnitsPerViewboxY?: number
  x: number
  y: number
  z: number
}

export type SvgInternalFlowHandle = {
  destroy: () => void
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>
  resample: () => void
  update: (options: Partial<SvgInternalFlowOptions>) => void
}

export const DEFAULT_SVG_INTERNAL_FLOW_OPTIONS: SvgInternalFlowOptions = {
  axialTextureFrequency: 22.0,
  axialTextureStrength: 0.13,
  coldBase: '#4f8fcd',
  coldBottomLowerSelector: '#cold_bottom_lower',
  coldBottomUpperSelector: '#cold_bottom_upper',
  coldBrightness: 1.08,
  coldGlow: '#8fc8ff',
  coldGlowIntensity: 0.34,
  coldGlowWidth: 2.05,
  coldHighlight: '#c7e8ff',
  coldOpacity: 1.0,
  coldTopLowerSelector: '#cold_top_lower',
  coldTopUpperSelector: '#cold_top_upper',
  coreWidth: 1.0,
  edgeFadeStart: 0.15,
  flowBend: 0.1,
  flowSpeed: 0.78,
  height: 4.0,
  filamentStrength: 1.0,
  layerStrength: 0.95,
  tailFadeEnd: 1.0,
  tailFadeStart: 0.72,
  layerThickness: 0.3,
  microScaleX: 18.0,
  microScaleY: 4.2,
  microSpeed: 1.25,
  microTextureStrength: 0.07,
  pathOverrides: undefined,
  shimmer: 0.03,
  svgEl: undefined,
  svgUrl: undefined,
  viewboxH: 500,
  viewboxW: 1000,
  wallSlowdown: 0.24,
  warmBase: '#ff7b35',
  warmBottomLowerSelector: '#warm_bottom_lower',
  warmBottomUpperSelector: '#warm_bottom_upper',
  warmBrightness: 1.02,
  warmEnabled: true,
  warmGlow: '#ff4b35',
  warmGlowIntensity: 0.26,
  warmGlowWidth: 1.75,
  warmHighlight: '#ffd29a',
  warmOpacity: 0.95,
  warmTopLowerSelector: '#warm_top_lower',
  warmTopUpperSelector: '#warm_top_upper',
  volumeFlowScale: 6.0,
  volumeStrength: 0.0,
  volumeTextureStrength: 0.45,
  width: 8.0,
  worldUnitsPerViewboxX: undefined,
  worldUnitsPerViewboxY: undefined,
  x: -1.9,
  y: 0.0,
  z: 0.01,
}

function samplePathToArray(
  pathEl: SVGPathElement,
  row: number,
  viewboxW: number,
  viewboxH: number,
  data: Float32Array,
  transform: {
    mirrorAxisY?: number
    mirrorY?: boolean
  } = {}
) {
  const len = pathEl.getTotalLength()
  const denseSampleCount = Math.max(SAMPLE_COUNT * 16, Math.ceil(len * 2))
  const points: Array<{ x: number; y: number }> = []
  const yValues = new Float32Array(SAMPLE_COUNT)
  const smoothedYValues = new Float32Array(SAMPLE_COUNT)

  for (let i = 0; i < denseSampleCount; i += 1) {
    const t = i / (denseSampleCount - 1)
    const point = pathEl.getPointAtLength(len * t)
    let normalizedY = 1.0 - point.y / viewboxH
    if (transform.mirrorY) {
      const mirrorAxisY = transform.mirrorAxisY ?? 0.5
      normalizedY = mirrorAxisY * 2 - normalizedY
    }
    points.push({
      x: point.x / viewboxW,
      y: normalizedY,
    })
  }

  points.sort((a, b) => a.x - b.x)

  let cursor = 0
  for (let i = 0; i < SAMPLE_COUNT; i += 1) {
    const targetX = i / (SAMPLE_COUNT - 1)

    while (cursor < points.length - 2 && points[cursor + 1].x < targetX) {
      cursor += 1
    }

    const left = points[cursor]
    const right = points[Math.min(cursor + 1, points.length - 1)]
    const span = right.x - left.x
    const mixAmount =
      Math.abs(span) < 1e-6 ? 0 : THREE.MathUtils.clamp((targetX - left.x) / span, 0, 1)
    yValues[i] = THREE.MathUtils.lerp(left.y, right.y, mixAmount)
  }

  const SMOOTH_SIGMA = 5.0
  const SMOOTH_RADIUS = Math.ceil(3 * SMOOTH_SIGMA) // 15 samples
  for (let i = 0; i < SAMPLE_COUNT; i += 1) {
    let weightSum = 0
    let valueSum = 0
    for (let k = -SMOOTH_RADIUS; k <= SMOOTH_RADIUS; k += 1) {
      const j = Math.max(0, Math.min(SAMPLE_COUNT - 1, i + k))
      const w = Math.exp(-(k * k) / (2 * SMOOTH_SIGMA * SMOOTH_SIGMA))
      valueSum += yValues[j] * w
      weightSum += w
    }
    smoothedYValues[i] = valueSum / weightSum
  }

  for (let i = 0; i < SAMPLE_COUNT; i += 1) {
    const targetX = i / (SAMPLE_COUNT - 1)

    const idx = (row * SAMPLE_COUNT + i) * 4
    data[idx + 0] = targetX
    data[idx + 1] = smoothedYValues[i]
    data[idx + 2] = 0
    data[idx + 3] = 1
  }
}

function parseViewBox(root: SVGSVGElement | null, fallbackW: number, fallbackH: number) {
  if (!root) {
    return { viewboxH: fallbackH, viewboxW: fallbackW }
  }

  const viewBoxParts = root
    .getAttribute('viewBox')
    ?.trim()
    .split(/[\s,]+/)
    .map((part) => Number.parseFloat(part))

  if (viewBoxParts && viewBoxParts.length >= 4 && Number.isFinite(viewBoxParts[2]) && Number.isFinite(viewBoxParts[3])) {
    return {
      viewboxH: viewBoxParts[3],
      viewboxW: viewBoxParts[2],
    }
  }

  const width = Number.parseFloat(root.getAttribute('width') ?? '')
  const height = Number.parseFloat(root.getAttribute('height') ?? '')

  return {
    viewboxH: Number.isFinite(height) ? height : fallbackH,
    viewboxW: Number.isFinite(width) ? width : fallbackW,
  }
}

function resolveGeometrySize(
  options: SvgInternalFlowOptions,
  viewboxW: number,
  viewboxH: number
) {
  return {
    width:
      options.worldUnitsPerViewboxX !== undefined
        ? viewboxW * options.worldUnitsPerViewboxX
        : options.width,
    height:
      options.worldUnitsPerViewboxY !== undefined
        ? viewboxH * options.worldUnitsPerViewboxY
        : options.height,
  }
}

type ResolvedSvgSource = {
  hasSource: boolean
  svgRoot: ParentNode | null
  viewboxH: number
  viewboxW: number
}

type ResolvedPathSource = {
  pathKey: SvgInternalFlowPathKey
  mirrorAxisY?: number
  mirrorY?: boolean
  selector?: string
  svgRoot: ParentNode | null
  viewboxH: number
  viewboxW: number
}

async function resolveSvgSourceFromInput({
  fallbackH,
  fallbackW,
  svgEl,
  svgUrl,
}: {
  fallbackH: number
  fallbackW: number
  svgEl?: SVGSVGElement
  svgUrl?: string
}): Promise<ResolvedSvgSource> {
  if (svgUrl) {
    const response = await fetch(svgUrl)
    if (!response.ok) {
      throw new Error(`[createSvgInternalFlow] HTTP ${response.status} fetching ${svgUrl}`)
    }

    const text = await response.text()
    const doc = new DOMParser().parseFromString(text, 'image/svg+xml')
    if (doc.querySelector('parsererror')) {
      throw new Error(`[createSvgInternalFlow] SVG parse error in ${svgUrl}`)
    }

    const svgRoot = doc.querySelector('svg')
    const viewBox = parseViewBox(svgRoot, fallbackW, fallbackH)
    return {
      hasSource: true,
      svgRoot,
      viewboxH: viewBox.viewboxH,
      viewboxW: viewBox.viewboxW,
    }
  }

  if (svgEl) {
    const viewBox = parseViewBox(svgEl, fallbackW, fallbackH)
    return {
      hasSource: true,
      svgRoot: svgEl,
      viewboxH: viewBox.viewboxH,
      viewboxW: viewBox.viewboxW,
    }
  }

  return {
    hasSource: false,
    svgRoot: null,
    viewboxH: fallbackH,
    viewboxW: fallbackW,
  }
}

async function resolvePathSources(options: SvgInternalFlowOptions) {
  const cache = new Map<string, ResolvedSvgSource>()
  const globalSource = await resolveSvgSourceFromInput({
    fallbackH: options.viewboxH,
    fallbackW: options.viewboxW,
    svgEl: options.svgEl,
    svgUrl: options.svgUrl,
  })

  const getSource = async (
    svgUrl: string | undefined,
    svgEl: SVGSVGElement | undefined
  ): Promise<ResolvedSvgSource> => {
    if (svgUrl) {
      const cacheKey = `url:${svgUrl}`
      const cached = cache.get(cacheKey)
      if (cached) {
        return cached
      }

      const resolved = await resolveSvgSourceFromInput({
        fallbackH: options.viewboxH,
        fallbackW: options.viewboxW,
        svgUrl,
      })
      cache.set(cacheKey, resolved)
      return resolved
    }

    if (svgEl) {
      return resolveSvgSourceFromInput({
        fallbackH: options.viewboxH,
        fallbackW: options.viewboxW,
        svgEl,
      })
    }

    return globalSource
  }

  let primaryViewboxW = globalSource.viewboxW
  let primaryViewboxH = globalSource.viewboxH
  let foundPrimary = globalSource.hasSource

  const sources: ResolvedPathSource[] = []

  for (const config of PATH_CONFIGS) {
    const override = options.pathOverrides?.[config.key]
    const source = await getSource(override?.svgUrl, override?.svgEl)
    if (!foundPrimary && source.hasSource) {
      primaryViewboxW = source.viewboxW
      primaryViewboxH = source.viewboxH
      foundPrimary = true
    }

    const selector = override ? override.selector : options[config.selectorKey]
    sources.push({
      pathKey: config.key,
      mirrorAxisY: override?.mirrorAxisY,
      mirrorY: override?.mirrorY,
      selector,
      svgRoot: source.svgRoot,
      viewboxH: source.viewboxH,
      viewboxW: source.viewboxW,
    })
  }

  return {
    primaryViewboxH,
    primaryViewboxW,
    sources,
  }
}

function createPathTextureFromSources(sources: ResolvedPathSource[]) {
  const data = new Float32Array(SAMPLE_COUNT * PATH_ROWS * 4)

  const pickPathElement = (svgRoot: ParentNode, source: ResolvedPathSource) => {
    if (source.selector) {
      return svgRoot.querySelector<SVGPathElement>(source.selector)
    }

    const pathElements = Array.from(svgRoot.querySelectorAll<SVGPathElement>('path'))
    if (pathElements.length === 1) {
      return pathElements[0]
    }

    throw new Error(
      `[createSvgInternalFlow] Multiple <path> elements found for "${source.pathKey}" without an explicit selector.`
    )
  }

  sources.forEach((source, row) => {
    if (!source.svgRoot) {
      return
    }

    const pathEl = pickPathElement(source.svgRoot, source)
    if (!pathEl) {
      return
    }

    samplePathToArray(pathEl, row, source.viewboxW, source.viewboxH, data, {
      mirrorAxisY: source.mirrorAxisY,
      mirrorY: source.mirrorY,
    })
  })

  const texture = new THREE.DataTexture(
    data,
    SAMPLE_COUNT,
    PATH_ROWS,
    THREE.RGBAFormat,
    THREE.FloatType
  )
  texture.needsUpdate = true
  texture.magFilter = THREE.LinearFilter
  texture.minFilter = THREE.LinearFilter
  texture.wrapS = THREE.ClampToEdgeWrapping
  texture.wrapT = THREE.ClampToEdgeWrapping
  return texture
}

const VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  varying vec2 vUv;

  uniform float uTime;
  uniform sampler2D uPathTex;

  uniform float uFlowSpeed;
  uniform float uAxialTextureFrequency;
  uniform float uAxialTextureStrength;
  uniform float uMicroSpeed;
  uniform float uWallSlowdown;
  uniform float uFlowBend;
  uniform float uCoreWidth;
  uniform float uFilamentStrength;
  uniform float uLayerStrength;
  uniform float uLayerThickness;
  uniform float uMicroTextureStrength;
  uniform float uMicroScaleX;
  uniform float uMicroScaleY;
  uniform float uShimmer;
  uniform float uVolumeFlowScale;
  uniform float uVolumeStrength;
  uniform float uVolumeTextureStrength;

  uniform float uColdOpacity;
  uniform float uColdBrightness;
  uniform vec3 uColdBase;
  uniform vec3 uColdHighlight;
  uniform vec3 uColdGlow;
  uniform float uColdGlowIntensity;
  uniform float uColdGlowWidth;

  uniform float uWarmEnabled;
  uniform float uWarmOpacity;
  uniform float uWarmBrightness;
  uniform vec3 uWarmBase;
  uniform vec3 uWarmHighlight;
  uniform vec3 uWarmGlow;
  uniform float uWarmGlowIntensity;
  uniform float uWarmGlowWidth;

  uniform float uEdgeFadeStart;
  uniform float uTailFadeEnd;
  uniform float uTailFadeStart;

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      v += a * noise(p);
      p *= 2.02;
      a *= 0.5;
    }
    return v;
  }

  float rowV(float row) {
    return (row + 0.5) / 8.0;
  }

  vec4 pathSample(float row, float x) {
    return texture2D(uPathTex, vec2(clamp(x, 0.0, 1.0), rowV(row)));
  }

  float pathY(float row, float x) {
    return pathSample(row, x).y;
  }

  float pathSlope(float row, float x) {
    float e = 1.0 / 256.0;
    return (pathY(row, x + e) - pathY(row, x - e)) / (2.0 * e);
  }

  float rangeGate(float x, float a, float b, float soft) {
    return smoothstep(a, a + soft, x) * (1.0 - smoothstep(b - soft, b, x));
  }

  vec4 channelGeometry(vec2 uv, float upperRow, float lowerRow) {
    vec4 upperTex = pathSample(upperRow, uv.x);
    vec4 lowerTex = pathSample(lowerRow, uv.x);
    float upper = upperTex.y;
    float lower = lowerTex.y;
    float center = (upper + lower) * 0.5;
    float width = max(abs(lower - upper) * 0.5, 0.001);
    return vec4(center, width, upperTex.a, lowerTex.a);
  }

  float softSheet(float across, float center, float thickness) {
    float d = abs(across - center);
    return exp(-(d * d) / max(thickness * thickness, 0.0001));
  }

  float stableLayerProfile(float across) {
    float shapedAcross = across / max(uCoreWidth, 0.001);
    float s1 = softSheet(shapedAcross, -0.34, uLayerThickness * 1.10);
    float s2 = softSheet(shapedAcross, 0.0, uLayerThickness * 0.95);
    float s3 = softSheet(shapedAcross, 0.32, uLayerThickness * 1.05);
    float sheets = s1 * 0.72 + s2 * 0.98 + s3 * 0.72;
    float core = exp(-shapedAcross * shapedAcross * 4.2) * 0.50;
    return sheets * 0.72 + core;
  }

  float movingBrightness(float along, float across, float t, float phaseOffset) {
    float phase = along * uAxialTextureFrequency - t * uFlowSpeed * 6.0 + phaseOffset;
    float wave = sin(phase) * 0.50 + sin(phase * 1.67 + across * 1.2) * 0.22;
    return 1.0 + wave * uAxialTextureStrength * exp(-across * across * 1.5);
  }

  float microTexture(float along, float across, float t, float phaseOffset) {
    vec2 p = vec2(along * uMicroScaleX - t * uMicroSpeed * 3.0 + phaseOffset, across * uMicroScaleY);
    float n1 = noise(p);
    float n2 = noise(p * vec2(1.8, 1.35) + vec2(4.2, 1.7));
    return 1.0 + (mix(n1, n2, 0.42) - 0.5) * uMicroTextureStrength;
  }

  vec3 renderSvgFlow(vec2 uv, float upperRow, float lowerRow, float isWarm, float phaseOffset, float t) {
    vec4 g = channelGeometry(uv, upperRow, lowerRow);
    if (g.z < 0.5 || g.w < 0.5) {
      return vec3(0.0);
    }
    float center = g.x;
    float width = g.y;
    float localY = uv.y - center;
    float nY = abs(localY) / max(width, 0.001);
    float tailFade = 1.0 - smoothstep(uTailFadeStart, uTailFadeEnd, uv.x);
    float thermalIgnition = mix(1.0, smoothstep(0.43, 0.52, uv.x), isWarm);
    float axialMask = rangeGate(uv.x, 0.0, 1.0, 0.035) * tailFade * thermalIgnition;
    float mask = (1.0 - smoothstep(uEdgeFadeStart, 1.0, nY)) * axialMask;
    float slope = (pathSlope(upperRow, uv.x) + pathSlope(lowerRow, uv.x)) * 0.5;
    float wall = smoothstep(0.45, 1.0, nY);
    float wallSpeed = mix(1.0, 1.0 - uWallSlowdown, wall);
    float along = uv.x + localY * slope * uFlowBend;
    float across = localY / max(width, 0.001);
    float profile = stableLayerProfile(across);
    float motion = movingBrightness(along, across, t * wallSpeed, phaseOffset + isWarm * 2.3);
    float micro = microTexture(along, across, t * wallSpeed, phaseOffset + isWarm * 4.1);
    float shimmerV = 1.0 + sin(along * 26.0 - t * 4.0 + phaseOffset) * uShimmer * exp(-nY * nY * 1.6);
    float volumeNoise = fbm(
      vec2(
        along * uVolumeFlowScale - t * uFlowSpeed * 0.42 + phaseOffset * 0.63,
        across * 1.42 + phaseOffset
      )
    );
    float volumeRipple = sin(
      along * uVolumeFlowScale * 1.8 -
      t * uFlowSpeed * 1.12 +
      volumeNoise * 2.4 +
      across * 1.1
    );
    float volumeMotion =
      1.0 +
      (volumeNoise - 0.5) * uVolumeTextureStrength +
      volumeRipple * uVolumeTextureStrength * 0.1;
    float volumeMask = (1.0 - smoothstep(0.70, 1.05, nY)) * axialMask;
    float volume = volumeMask *
      (0.58 + exp(-nY * nY * 1.15) * 0.42) *
      volumeMotion *
      uVolumeStrength;
    float body = mask * profile * motion * micro * shimmerV * uLayerStrength * uFilamentStrength;
    float core = mask * exp(-nY * nY * 13.0) * (0.82 + motion * 0.12 + micro * 0.06) * uLayerStrength * uFilamentStrength;
    float highlight = mask * smoothstep(0.62, 1.08, profile) * exp(-nY * nY * 1.7) * (0.80 + micro * 0.20) * uLayerStrength * uFilamentStrength;
    float edge = mask * smoothstep(0.72, 1.02, nY) * (1.0 - smoothstep(1.0, 1.24, nY)) * uLayerStrength * uFilamentStrength;
    float glowWidth = mix(uColdGlowWidth, uWarmGlowWidth, isWarm);
    float glowIntensity = mix(uColdGlowIntensity, uWarmGlowIntensity, isWarm);
    vec3 baseColor = mix(uColdBase, uWarmBase, isWarm);
    vec3 highlightColor = mix(uColdHighlight, uWarmHighlight, isWarm);
    vec3 glowColor = mix(uColdGlow, uWarmGlow, isWarm);
    float brightness = mix(uColdBrightness, uWarmBrightness, isWarm);
    float opacity = mix(uColdOpacity, uWarmOpacity, isWarm);
    float haloNY = abs(localY) / max(width * glowWidth, 0.001);
    float halo = (1.0 - smoothstep(0.62, 1.0, haloNY)) * rangeGate(uv.x, 0.0, 1.0, 0.035) * tailFade * thermalIgnition * uLayerStrength;

    vec3 col = vec3(0.0);
    col += mix(baseColor, glowColor, 0.22) * volume * brightness;
    col += glowColor * halo * glowIntensity * brightness;
    col += baseColor * body * 0.32 * brightness;
    col += highlightColor * highlight * 0.18 * brightness;
    col += highlightColor * core * mix(0.30, 0.38, isWarm) * brightness;
    col += glowColor * edge * 0.07 * brightness;
    return col * opacity;
  }

  void main() {
    float t = uTime;
    vec3 col = vec3(0.0);

    col += renderSvgFlow(vUv, 0.0, 1.0, 0.0, 1.7, t);
    col += renderSvgFlow(vUv, 2.0, 3.0, 0.0, 3.4, t);

    if (uWarmEnabled > 0.5) {
      col += renderSvgFlow(vUv, 4.0, 5.0, 1.0, 2.1, t);
      col += renderSvgFlow(vUv, 6.0, 7.0, 1.0, 4.2, t);
    }

    gl_FragColor = vec4(col, 1.0);
  }
`

export function createSvgInternalFlow(
  scene: THREE.Scene,
  initialOptions: Partial<SvgInternalFlowOptions> = {}
): SvgInternalFlowHandle {
  const currentOptions: SvgInternalFlowOptions = {
    ...DEFAULT_SVG_INTERNAL_FLOW_OPTIONS,
    ...initialOptions,
  }

  let pathTexture = createPathTextureFromSources([])
  let rebuildToken = 0
  let destroyed = false
  let resolvedViewboxW = currentOptions.viewboxW
  let resolvedViewboxH = currentOptions.viewboxH

  const uniforms = {
    uAxialTextureFrequency: { value: currentOptions.axialTextureFrequency },
    uAxialTextureStrength: { value: currentOptions.axialTextureStrength },
    uColdBase: { value: new THREE.Color(currentOptions.coldBase) },
    uColdBrightness: { value: currentOptions.coldBrightness },
    uColdGlow: { value: new THREE.Color(currentOptions.coldGlow) },
    uColdGlowIntensity: { value: currentOptions.coldGlowIntensity },
    uColdGlowWidth: { value: currentOptions.coldGlowWidth },
    uColdHighlight: { value: new THREE.Color(currentOptions.coldHighlight) },
    uColdOpacity: { value: currentOptions.coldOpacity },
    uCoreWidth: { value: currentOptions.coreWidth },
    uEdgeFadeStart: { value: currentOptions.edgeFadeStart },
    uFilamentStrength: { value: currentOptions.filamentStrength },
    uFlowBend: { value: currentOptions.flowBend },
    uFlowSpeed: { value: currentOptions.flowSpeed },
    uLayerStrength: { value: currentOptions.layerStrength },
    uLayerThickness: { value: currentOptions.layerThickness },
    uMicroScaleX: { value: currentOptions.microScaleX },
    uMicroScaleY: { value: currentOptions.microScaleY },
    uMicroSpeed: { value: currentOptions.microSpeed },
    uMicroTextureStrength: { value: currentOptions.microTextureStrength },
    uPathTex: { value: pathTexture },
    uShimmer: { value: currentOptions.shimmer },
    uTailFadeEnd: { value: currentOptions.tailFadeEnd },
    uTailFadeStart: { value: currentOptions.tailFadeStart },
    uTime: { value: 0 },
    uVolumeFlowScale: { value: currentOptions.volumeFlowScale },
    uVolumeStrength: { value: currentOptions.volumeStrength },
    uVolumeTextureStrength: { value: currentOptions.volumeTextureStrength },
    uWallSlowdown: { value: currentOptions.wallSlowdown },
    uWarmBase: { value: new THREE.Color(currentOptions.warmBase) },
    uWarmBrightness: { value: currentOptions.warmBrightness },
    uWarmEnabled: { value: currentOptions.warmEnabled ? 1 : 0 },
    uWarmGlow: { value: new THREE.Color(currentOptions.warmGlow) },
    uWarmGlowIntensity: { value: currentOptions.warmGlowIntensity },
    uWarmGlowWidth: { value: currentOptions.warmGlowWidth },
    uWarmHighlight: { value: new THREE.Color(currentOptions.warmHighlight) },
    uWarmOpacity: { value: currentOptions.warmOpacity },
  }

  const material = new THREE.ShaderMaterial({
    blending: THREE.AdditiveBlending,
    depthTest: false,
    depthWrite: false,
    fragmentShader: FRAGMENT_SHADER,
    transparent: true,
    uniforms,
    vertexShader: VERTEX_SHADER,
  })

  const initialGeometrySize = resolveGeometrySize(
    currentOptions,
    resolvedViewboxW,
    resolvedViewboxH
  )
  const geometry = new THREE.PlaneGeometry(initialGeometrySize.width, initialGeometrySize.height)
  const mesh = new THREE.Mesh(geometry, material)
  mesh.position.set(currentOptions.x, currentOptions.y, currentOptions.z)
  mesh.onBeforeRender = () => {
    uniforms.uTime.value = performance.now() * 0.001
  }
  scene.add(mesh)

  const rebuildGeometry = () => {
    const geometrySize = resolveGeometrySize(
      currentOptions,
      resolvedViewboxW,
      resolvedViewboxH
    )
    mesh.geometry.dispose()
    mesh.geometry = new THREE.PlaneGeometry(geometrySize.width, geometrySize.height)
  }

  const rebuildTexture = async () => {
    const token = ++rebuildToken

    try {
      const resolved = await resolvePathSources(currentOptions)
      if (destroyed || token !== rebuildToken) {
        return
      }

      const nextTexture = createPathTextureFromSources(resolved.sources)
      resolvedViewboxW = resolved.primaryViewboxW
      resolvedViewboxH = resolved.primaryViewboxH
      pathTexture.dispose()
      pathTexture = nextTexture
      uniforms.uPathTex.value = nextTexture
      if (
        currentOptions.worldUnitsPerViewboxX !== undefined ||
        currentOptions.worldUnitsPerViewboxY !== undefined
      ) {
        rebuildGeometry()
      }
    } catch (error) {
      console.error('[createSvgInternalFlow] Failed to rebuild SVG path texture:', error)
    }
  }

  void rebuildTexture()

  const update = (options: Partial<SvgInternalFlowOptions>) => {
    let shouldRebuildGeometry = false
    let shouldRebuildTexture = false

    const textureKeys: Array<keyof SvgInternalFlowOptions> = [
      'svgEl',
      'svgUrl',
      'viewboxW',
      'viewboxH',
      'worldUnitsPerViewboxX',
      'worldUnitsPerViewboxY',
      'pathOverrides',
      'coldTopUpperSelector',
      'coldTopLowerSelector',
      'coldBottomUpperSelector',
      'coldBottomLowerSelector',
      'warmTopUpperSelector',
      'warmTopLowerSelector',
      'warmBottomUpperSelector',
      'warmBottomLowerSelector',
    ]

    textureKeys.forEach((key) => {
      const value = options[key]
      if (value !== undefined && value !== currentOptions[key]) {
        currentOptions[key] = value as never
        shouldRebuildTexture = true
      }
    })

    if (options.width !== undefined && options.width !== currentOptions.width) {
      currentOptions.width = options.width
      shouldRebuildGeometry = currentOptions.worldUnitsPerViewboxX === undefined
    }
    if (options.height !== undefined && options.height !== currentOptions.height) {
      currentOptions.height = options.height
      shouldRebuildGeometry = currentOptions.worldUnitsPerViewboxY === undefined
    }
    if (options.x !== undefined) {
      currentOptions.x = options.x
    }
    if (options.y !== undefined) {
      currentOptions.y = options.y
    }
    if (options.z !== undefined) {
      currentOptions.z = options.z
    }
    mesh.position.set(currentOptions.x, currentOptions.y, currentOptions.z)

    if (options.flowSpeed !== undefined) {
      currentOptions.flowSpeed = options.flowSpeed
      uniforms.uFlowSpeed.value = options.flowSpeed
    }
    if (options.axialTextureFrequency !== undefined) {
      currentOptions.axialTextureFrequency = options.axialTextureFrequency
      uniforms.uAxialTextureFrequency.value = options.axialTextureFrequency
    }
    if (options.axialTextureStrength !== undefined) {
      currentOptions.axialTextureStrength = options.axialTextureStrength
      uniforms.uAxialTextureStrength.value = options.axialTextureStrength
    }
    if (options.microSpeed !== undefined) {
      currentOptions.microSpeed = options.microSpeed
      uniforms.uMicroSpeed.value = options.microSpeed
    }
    if (options.wallSlowdown !== undefined) {
      currentOptions.wallSlowdown = options.wallSlowdown
      uniforms.uWallSlowdown.value = options.wallSlowdown
    }
    if (options.flowBend !== undefined) {
      currentOptions.flowBend = options.flowBend
      uniforms.uFlowBend.value = options.flowBend
    }
    if (options.filamentStrength !== undefined) {
      currentOptions.filamentStrength = options.filamentStrength
      uniforms.uFilamentStrength.value = options.filamentStrength
    }
    if (options.coreWidth !== undefined) {
      currentOptions.coreWidth = options.coreWidth
      uniforms.uCoreWidth.value = options.coreWidth
    }
    if (options.edgeFadeStart !== undefined) {
      currentOptions.edgeFadeStart = options.edgeFadeStart
      uniforms.uEdgeFadeStart.value = options.edgeFadeStart
    }
    if (options.layerStrength !== undefined) {
      currentOptions.layerStrength = options.layerStrength
      uniforms.uLayerStrength.value = options.layerStrength
    }
    if (options.layerThickness !== undefined) {
      currentOptions.layerThickness = options.layerThickness
      uniforms.uLayerThickness.value = options.layerThickness
    }
    if (options.microTextureStrength !== undefined) {
      currentOptions.microTextureStrength = options.microTextureStrength
      uniforms.uMicroTextureStrength.value = options.microTextureStrength
    }
    if (options.microScaleX !== undefined) {
      currentOptions.microScaleX = options.microScaleX
      uniforms.uMicroScaleX.value = options.microScaleX
    }
    if (options.microScaleY !== undefined) {
      currentOptions.microScaleY = options.microScaleY
      uniforms.uMicroScaleY.value = options.microScaleY
    }
    if (options.shimmer !== undefined) {
      currentOptions.shimmer = options.shimmer
      uniforms.uShimmer.value = options.shimmer
    }
    if (options.tailFadeEnd !== undefined) {
      currentOptions.tailFadeEnd = options.tailFadeEnd
      uniforms.uTailFadeEnd.value = options.tailFadeEnd
    }
    if (options.tailFadeStart !== undefined) {
      currentOptions.tailFadeStart = options.tailFadeStart
      uniforms.uTailFadeStart.value = options.tailFadeStart
    }
    if (options.volumeFlowScale !== undefined) {
      currentOptions.volumeFlowScale = options.volumeFlowScale
      uniforms.uVolumeFlowScale.value = options.volumeFlowScale
    }
    if (options.volumeStrength !== undefined) {
      currentOptions.volumeStrength = options.volumeStrength
      uniforms.uVolumeStrength.value = options.volumeStrength
    }
    if (options.volumeTextureStrength !== undefined) {
      currentOptions.volumeTextureStrength = options.volumeTextureStrength
      uniforms.uVolumeTextureStrength.value = options.volumeTextureStrength
    }

    if (options.coldOpacity !== undefined) {
      currentOptions.coldOpacity = options.coldOpacity
      uniforms.uColdOpacity.value = options.coldOpacity
    }
    if (options.coldBrightness !== undefined) {
      currentOptions.coldBrightness = options.coldBrightness
      uniforms.uColdBrightness.value = options.coldBrightness
    }
    if (options.coldBase !== undefined) {
      currentOptions.coldBase = options.coldBase
      uniforms.uColdBase.value.set(options.coldBase)
    }
    if (options.coldHighlight !== undefined) {
      currentOptions.coldHighlight = options.coldHighlight
      uniforms.uColdHighlight.value.set(options.coldHighlight)
    }
    if (options.coldGlow !== undefined) {
      currentOptions.coldGlow = options.coldGlow
      uniforms.uColdGlow.value.set(options.coldGlow)
    }
    if (options.coldGlowIntensity !== undefined) {
      currentOptions.coldGlowIntensity = options.coldGlowIntensity
      uniforms.uColdGlowIntensity.value = options.coldGlowIntensity
    }
    if (options.coldGlowWidth !== undefined) {
      currentOptions.coldGlowWidth = options.coldGlowWidth
      uniforms.uColdGlowWidth.value = options.coldGlowWidth
    }

    if (options.warmEnabled !== undefined) {
      currentOptions.warmEnabled = options.warmEnabled
      uniforms.uWarmEnabled.value = options.warmEnabled ? 1 : 0
    }
    if (options.warmOpacity !== undefined) {
      currentOptions.warmOpacity = options.warmOpacity
      uniforms.uWarmOpacity.value = options.warmOpacity
    }
    if (options.warmBrightness !== undefined) {
      currentOptions.warmBrightness = options.warmBrightness
      uniforms.uWarmBrightness.value = options.warmBrightness
    }
    if (options.warmBase !== undefined) {
      currentOptions.warmBase = options.warmBase
      uniforms.uWarmBase.value.set(options.warmBase)
    }
    if (options.warmHighlight !== undefined) {
      currentOptions.warmHighlight = options.warmHighlight
      uniforms.uWarmHighlight.value.set(options.warmHighlight)
    }
    if (options.warmGlow !== undefined) {
      currentOptions.warmGlow = options.warmGlow
      uniforms.uWarmGlow.value.set(options.warmGlow)
    }
    if (options.warmGlowIntensity !== undefined) {
      currentOptions.warmGlowIntensity = options.warmGlowIntensity
      uniforms.uWarmGlowIntensity.value = options.warmGlowIntensity
    }
    if (options.warmGlowWidth !== undefined) {
      currentOptions.warmGlowWidth = options.warmGlowWidth
      uniforms.uWarmGlowWidth.value = options.warmGlowWidth
    }

    if (shouldRebuildTexture) {
      void rebuildTexture()
    }
    if (shouldRebuildGeometry) {
      rebuildGeometry()
    }
  }

  return {
    mesh,
    update,
    resample: () => {
      void rebuildTexture()
    },
    destroy: () => {
      destroyed = true
      scene.remove(mesh)
      mesh.onBeforeRender = () => {}
      mesh.geometry.dispose()
      material.dispose()
      pathTexture.dispose()
    },
  }
}
