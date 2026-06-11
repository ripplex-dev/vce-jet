import * as THREE from 'three'

const SAMPLE_COUNT = 256
const PATH_ROWS = 2

export type SvgGradientIntakeFlowOptions = {
  height: number
  intakeBaseDensity: number
  intakeCenterOffset: number
  intakeCoarseDensity: number
  intakeEnd: number
  intakeEndColor: string
  intakeEntryFadeEnd: number
  intakeEntryFadeStart: number
  intakeFadeEnd: number
  intakeFadeStart: number
  intakeFineDensity: number
  intakeGlow: string
  intakeGlowIntensity: number
  intakeGradientBias: number
  intakeHeightScale: number
  intakeMidColor: string
  intakeMidPosition: number
  intakeSpeed: number
  intakeStart: number
  intakeStartColor: string
  intakeStreakStrength: number
  intakeStrength: number
  lowerSelector?: string
  lowerPathIndex?: number
  svgEl?: SVGSVGElement
  svgUrl?: string
  upperSelector?: string
  upperPathIndex?: number
  viewboxH: number
  viewboxW: number
  width: number
  worldUnitsPerViewboxX?: number
  worldUnitsPerViewboxY?: number
}

export type SvgGradientIntakeFlowHandle = {
  destroy: () => void
  getOptions: () => SvgGradientIntakeFlowOptions
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>
  resample: () => void
  update: (options: Partial<SvgGradientIntakeFlowOptions>) => void
}

export const DEFAULT_SVG_GRADIENT_INTAKE_FLOW_OPTIONS: SvgGradientIntakeFlowOptions = {
  height: 4.5,
  intakeBaseDensity: 0.34,
  intakeCenterOffset: 0.0,
  intakeCoarseDensity: 0.52,
  intakeEnd: 1.0,
  intakeEndColor: '#ff4b35',
  intakeEntryFadeEnd: 0.1,
  intakeEntryFadeStart: 0.0,
  intakeFadeEnd: 1.0,
  intakeFadeStart: 0.72,
  intakeFineDensity: 0.2,
  intakeGlow: '#ff6b56',
  intakeGlowIntensity: 0.22,
  intakeGradientBias: 1.0,
  intakeHeightScale: 1.0,
  intakeMidColor: '#ffd29a',
  intakeMidPosition: 0.56,
  intakeSpeed: 0.62,
  intakeStart: 0.0,
  intakeStartColor: '#7fc8ff',
  intakeStreakStrength: 0.055,
  intakeStrength: 0.9,
  lowerPathIndex: undefined,
  lowerSelector: undefined,
  svgEl: undefined,
  svgUrl: undefined,
  upperPathIndex: undefined,
  upperSelector: undefined,
  viewboxH: 500,
  viewboxW: 1000,
  width: 2.3,
  worldUnitsPerViewboxX: undefined,
  worldUnitsPerViewboxY: undefined,
}

type ResolvedSvgSource = {
  svgRoot: ParentNode | null
  viewboxH: number
  viewboxW: number
}

function samplePathToArray(
  pathEl: SVGPathElement,
  row: number,
  viewboxW: number,
  viewboxH: number,
  data: Float32Array
) {
  const len = pathEl.getTotalLength()
  const denseSampleCount = Math.max(SAMPLE_COUNT * 16, Math.ceil(len * 2))
  const points: Array<{ x: number; y: number }> = []
  const yValues = new Float32Array(SAMPLE_COUNT)
  const smoothedYValues = new Float32Array(SAMPLE_COUNT)

  for (let i = 0; i < denseSampleCount; i += 1) {
    const t = i / (denseSampleCount - 1)
    const point = pathEl.getPointAtLength(len * t)
    points.push({
      x: point.x / viewboxW,
      y: 1.0 - point.y / viewboxH,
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

  for (let i = 0; i < SAMPLE_COUNT; i += 1) {
    const prev2 = yValues[Math.max(0, i - 2)]
    const prev1 = yValues[Math.max(0, i - 1)]
    const current = yValues[i]
    const next1 = yValues[Math.min(SAMPLE_COUNT - 1, i + 1)]
    const next2 = yValues[Math.min(SAMPLE_COUNT - 1, i + 2)]
    smoothedYValues[i] =
      (prev2 * 1 + prev1 * 2 + current * 3 + next1 * 2 + next2 * 1) / 9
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

  if (
    viewBoxParts &&
    viewBoxParts.length >= 4 &&
    Number.isFinite(viewBoxParts[2]) &&
    Number.isFinite(viewBoxParts[3])
  ) {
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

async function resolveSvgSource(
  options: SvgGradientIntakeFlowOptions
): Promise<ResolvedSvgSource> {
  if (options.svgUrl) {
    const response = await fetch(options.svgUrl)
    if (!response.ok) {
      throw new Error(
        `[createSvgGradientIntakeFlow] HTTP ${response.status} fetching ${options.svgUrl}`
      )
    }

    const text = await response.text()
    const doc = new DOMParser().parseFromString(text, 'image/svg+xml')
    if (doc.querySelector('parsererror')) {
      throw new Error(`[createSvgGradientIntakeFlow] SVG parse error in ${options.svgUrl}`)
    }

    const svgRoot = doc.querySelector('svg')
    const viewBox = parseViewBox(svgRoot, options.viewboxW, options.viewboxH)
    return {
      svgRoot,
      viewboxH: viewBox.viewboxH,
      viewboxW: viewBox.viewboxW,
    }
  }

  if (options.svgEl) {
    const viewBox = parseViewBox(options.svgEl, options.viewboxW, options.viewboxH)
    return {
      svgRoot: options.svgEl,
      viewboxH: viewBox.viewboxH,
      viewboxW: viewBox.viewboxW,
    }
  }

  return {
    svgRoot: null,
    viewboxH: options.viewboxH,
    viewboxW: options.viewboxW,
  }
}

function pickPathElement(
  svgRoot: ParentNode,
  selector: string | undefined,
  pathIndex: number | undefined,
  key: 'upper' | 'lower'
) {
  if (selector) {
    return svgRoot.querySelector<SVGPathElement>(selector)
  }

  const pathElements = Array.from(svgRoot.querySelectorAll<SVGPathElement>('path'))
  if (pathIndex !== undefined) {
    return pathElements[pathIndex] ?? null
  }
  if (pathElements.length === 1) {
    return pathElements[0]
  }

  throw new Error(
    `[createSvgGradientIntakeFlow] Multiple <path> elements found for "${key}" without an explicit selector.`
  )
}

function createPathTextureFromSvg(
  svgRoot: ParentNode | null,
  upperSelector: string | undefined,
  upperPathIndex: number | undefined,
  lowerSelector: string | undefined,
  lowerPathIndex: number | undefined,
  viewboxW: number,
  viewboxH: number
) {
  const data = new Float32Array(SAMPLE_COUNT * PATH_ROWS * 4)

  if (!svgRoot) {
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

  const upperPath = pickPathElement(svgRoot, upperSelector, upperPathIndex, 'upper')
  const lowerPath = pickPathElement(svgRoot, lowerSelector, lowerPathIndex, 'lower')

  if (!upperPath || !lowerPath) {
    throw new Error('[createSvgGradientIntakeFlow] Missing upper or lower path element.')
  }

  samplePathToArray(upperPath, 0, viewboxW, viewboxH, data)
  samplePathToArray(lowerPath, 1, viewboxW, viewboxH, data)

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

function resolveGeometrySize(
  options: SvgGradientIntakeFlowOptions,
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

  uniform float uIntakeStart;
  uniform float uIntakeEnd;
  uniform float uIntakeBaseDensity;
  uniform float uIntakeCoarseDensity;
  uniform float uIntakeEntryFadeStart;
  uniform float uIntakeEntryFadeEnd;
  uniform float uIntakeHeightScale;
  uniform float uIntakeCenterOffset;
  uniform float uIntakeFineDensity;
  uniform float uIntakeStrength;
  uniform float uIntakeSpeed;
  uniform float uIntakeStreakStrength;
  uniform float uIntakeFadeStart;
  uniform float uIntakeFadeEnd;
  uniform float uIntakeGlowIntensity;
  uniform float uIntakeGradientBias;
  uniform vec3 uIntakeStartColor;
  uniform vec3 uIntakeMidColor;
  uniform vec3 uIntakeEndColor;
  uniform float uIntakeMidPosition;
  uniform vec3 uIntakeGlow;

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
    return (row + 0.5) / 2.0;
  }

  float pathY(float row, float x) {
    return texture2D(uPathTex, vec2(clamp(x, 0.0, 1.0), rowV(row))).y;
  }

  float rangeGate(float x, float a, float b, float soft) {
    return smoothstep(a, a + soft, x) * (1.0 - smoothstep(b - soft, b, x));
  }

  float localX(float x, float a, float b) {
    return clamp((x - a) / max(b - a, 0.001), 0.0, 1.0);
  }

  vec4 channelGeometry(vec2 uv, float upperRow, float lowerRow, float heightScale, float centerOffset) {
    float upper = pathY(upperRow, uv.x);
    float lower = pathY(lowerRow, uv.x);
    float center = (upper + lower) * 0.5 + centerOffset;
    float width = max(abs(lower - upper) * 0.5 * heightScale, 0.001);
    return vec4(center, width, upper, lower);
  }

  vec3 renderIntake(vec2 uv, float t) {
    float x = localX(uv.x, uIntakeStart, uIntakeEnd);
    vec4 g = channelGeometry(vec2(x, uv.y), 0.0, 1.0, uIntakeHeightScale, uIntakeCenterOffset);
    float center = g.x;
    float width = g.y;
    float localY = uv.y - center;
    float nY = abs(localY) / max(width, 0.001);
    float exitFeather = max((uIntakeEnd - uIntakeStart) * 0.09, 0.05);
    float regionMask = smoothstep(uIntakeStart, uIntakeStart + 0.035, uv.x)
      * (1.0 - smoothstep(uIntakeEnd - exitFeather, uIntakeEnd, uv.x));
    float channelMask = 1.0 - smoothstep(0.62, 1.0, nY);
    float entryFade = smoothstep(uIntakeEntryFadeStart, uIntakeEntryFadeEnd, x);
    float endFade = 1.0 - smoothstep(uIntakeFadeStart, uIntakeFadeEnd, x);
    float mask = channelMask * regionMask * entryFade * endFade;
    float along = x;
    float across = localY / max(width, 0.001);

    float coarse = fbm(vec2(along * 4.2 - t * uIntakeSpeed * 1.8, across * 3.5));
    float fine = fbm(vec2(along * 12.0 - t * uIntakeSpeed * 3.0 + 2.0, across * 8.5));
    float streak = 1.0 + sin(along * 38.0 - t * 5.0) * uIntakeStreakStrength * exp(-across * across * 1.8);
    float density = mask * (uIntakeBaseDensity + coarse * uIntakeCoarseDensity + fine * uIntakeFineDensity) * streak * uIntakeStrength;

    float axialMix = pow(clamp(x, 0.0, 1.0), max(uIntakeGradientBias, 0.001));
    float midPosition = clamp(uIntakeMidPosition, 0.001, 0.999);
    float coldToWarm = smoothstep(0.0, midPosition, axialMix);
    float warmToHot = smoothstep(midPosition, 1.0, axialMix);
    vec3 bodyColor = mix(uIntakeStartColor, uIntakeMidColor, coldToWarm);
    bodyColor = mix(bodyColor, uIntakeEndColor, warmToHot);

    float haloNY = abs(localY) / max(width * 1.85, 0.001);
    float haloEndFade = 1.0 - smoothstep(max(uIntakeFadeStart - 0.10, 0.0), uIntakeFadeEnd, x);
    float halo = (1.0 - smoothstep(0.55, 1.0, haloNY)) * regionMask * entryFade * haloEndFade * uIntakeGlowIntensity;

    return uIntakeGlow * halo * 0.32 + bodyColor * density * 0.36;
  }

  void main() {
    vec3 col = renderIntake(vUv, uTime);
    gl_FragColor = vec4(col, 1.0);
  }
`

export function createSvgGradientIntakeFlow(
  scene: THREE.Scene,
  initialOptions: Partial<SvgGradientIntakeFlowOptions> = {}
): SvgGradientIntakeFlowHandle {
  const currentOptions: SvgGradientIntakeFlowOptions = {
    ...DEFAULT_SVG_GRADIENT_INTAKE_FLOW_OPTIONS,
    ...initialOptions,
  }

  let rebuildToken = 0
  let destroyed = false
  let resolvedViewboxW = currentOptions.viewboxW
  let resolvedViewboxH = currentOptions.viewboxH
  let pathTexture = createPathTextureFromSvg(
    null,
    currentOptions.upperSelector,
    currentOptions.upperPathIndex,
    currentOptions.lowerSelector,
    currentOptions.lowerPathIndex,
    currentOptions.viewboxW,
    currentOptions.viewboxH
  )

  const uniforms = {
    uTime: { value: 0 },
    uPathTex: { value: pathTexture },
    uIntakeBaseDensity: { value: currentOptions.intakeBaseDensity },
    uIntakeCenterOffset: { value: currentOptions.intakeCenterOffset },
    uIntakeCoarseDensity: { value: currentOptions.intakeCoarseDensity },
    uIntakeEnd: { value: currentOptions.intakeEnd },
    uIntakeEndColor: { value: new THREE.Color(currentOptions.intakeEndColor) },
    uIntakeEntryFadeEnd: { value: currentOptions.intakeEntryFadeEnd },
    uIntakeEntryFadeStart: { value: currentOptions.intakeEntryFadeStart },
    uIntakeFadeEnd: { value: currentOptions.intakeFadeEnd },
    uIntakeFadeStart: { value: currentOptions.intakeFadeStart },
    uIntakeFineDensity: { value: currentOptions.intakeFineDensity },
    uIntakeGlow: { value: new THREE.Color(currentOptions.intakeGlow) },
    uIntakeGlowIntensity: { value: currentOptions.intakeGlowIntensity },
    uIntakeGradientBias: { value: currentOptions.intakeGradientBias },
    uIntakeHeightScale: { value: currentOptions.intakeHeightScale },
    uIntakeMidColor: { value: new THREE.Color(currentOptions.intakeMidColor) },
    uIntakeMidPosition: { value: currentOptions.intakeMidPosition },
    uIntakeSpeed: { value: currentOptions.intakeSpeed },
    uIntakeStart: { value: currentOptions.intakeStart },
    uIntakeStartColor: { value: new THREE.Color(currentOptions.intakeStartColor) },
    uIntakeStreakStrength: { value: currentOptions.intakeStreakStrength },
    uIntakeStrength: { value: currentOptions.intakeStrength },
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
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(initialGeometrySize.width, initialGeometrySize.height),
    material
  )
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
      const source = await resolveSvgSource(currentOptions)
      if (destroyed || token !== rebuildToken) {
        return
      }

      resolvedViewboxW = source.viewboxW
      resolvedViewboxH = source.viewboxH
      const nextTexture = createPathTextureFromSvg(
        source.svgRoot,
        currentOptions.upperSelector,
        currentOptions.upperPathIndex,
        currentOptions.lowerSelector,
        currentOptions.lowerPathIndex,
        source.viewboxW,
        source.viewboxH
      )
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
      console.error('[createSvgGradientIntakeFlow] Failed to rebuild SVG path texture:', error)
    }
  }

  void rebuildTexture()

  const update = (options: Partial<SvgGradientIntakeFlowOptions>) => {
    let shouldRebuildTexture = false
    let shouldRebuildGeometry = false

    const textureKeys: Array<keyof SvgGradientIntakeFlowOptions> = [
      'svgEl',
      'svgUrl',
      'upperSelector',
      'upperPathIndex',
      'lowerSelector',
      'lowerPathIndex',
      'viewboxW',
      'viewboxH',
      'worldUnitsPerViewboxX',
      'worldUnitsPerViewboxY',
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
    if (options.intakeStart !== undefined) {
      currentOptions.intakeStart = options.intakeStart
      uniforms.uIntakeStart.value = options.intakeStart
    }
    if (options.intakeEnd !== undefined) {
      currentOptions.intakeEnd = options.intakeEnd
      uniforms.uIntakeEnd.value = options.intakeEnd
    }
    if (options.intakeBaseDensity !== undefined) {
      currentOptions.intakeBaseDensity = options.intakeBaseDensity
      uniforms.uIntakeBaseDensity.value = options.intakeBaseDensity
    }
    if (options.intakeCoarseDensity !== undefined) {
      currentOptions.intakeCoarseDensity = options.intakeCoarseDensity
      uniforms.uIntakeCoarseDensity.value = options.intakeCoarseDensity
    }
    if (options.intakeEntryFadeStart !== undefined) {
      currentOptions.intakeEntryFadeStart = options.intakeEntryFadeStart
      uniforms.uIntakeEntryFadeStart.value = options.intakeEntryFadeStart
    }
    if (options.intakeEntryFadeEnd !== undefined) {
      currentOptions.intakeEntryFadeEnd = options.intakeEntryFadeEnd
      uniforms.uIntakeEntryFadeEnd.value = options.intakeEntryFadeEnd
    }
    if (options.intakeCenterOffset !== undefined) {
      currentOptions.intakeCenterOffset = options.intakeCenterOffset
      uniforms.uIntakeCenterOffset.value = options.intakeCenterOffset
    }
    if (options.intakeFadeStart !== undefined) {
      currentOptions.intakeFadeStart = options.intakeFadeStart
      uniforms.uIntakeFadeStart.value = options.intakeFadeStart
    }
    if (options.intakeFadeEnd !== undefined) {
      currentOptions.intakeFadeEnd = options.intakeFadeEnd
      uniforms.uIntakeFadeEnd.value = options.intakeFadeEnd
    }
    if (options.intakeGlow !== undefined) {
      currentOptions.intakeGlow = options.intakeGlow
      uniforms.uIntakeGlow.value.set(options.intakeGlow)
    }
    if (options.intakeGlowIntensity !== undefined) {
      currentOptions.intakeGlowIntensity = options.intakeGlowIntensity
      uniforms.uIntakeGlowIntensity.value = options.intakeGlowIntensity
    }
    if (options.intakeHeightScale !== undefined) {
      currentOptions.intakeHeightScale = options.intakeHeightScale
      uniforms.uIntakeHeightScale.value = options.intakeHeightScale
    }
    if (options.intakeMidColor !== undefined) {
      currentOptions.intakeMidColor = options.intakeMidColor
      uniforms.uIntakeMidColor.value.set(options.intakeMidColor)
    }
    if (options.intakeMidPosition !== undefined) {
      currentOptions.intakeMidPosition = options.intakeMidPosition
      uniforms.uIntakeMidPosition.value = options.intakeMidPosition
    }
    if (options.intakeFineDensity !== undefined) {
      currentOptions.intakeFineDensity = options.intakeFineDensity
      uniforms.uIntakeFineDensity.value = options.intakeFineDensity
    }
    if (options.intakeSpeed !== undefined) {
      currentOptions.intakeSpeed = options.intakeSpeed
      uniforms.uIntakeSpeed.value = options.intakeSpeed
    }
    if (options.intakeStreakStrength !== undefined) {
      currentOptions.intakeStreakStrength = options.intakeStreakStrength
      uniforms.uIntakeStreakStrength.value = options.intakeStreakStrength
    }
    if (options.intakeStrength !== undefined) {
      currentOptions.intakeStrength = options.intakeStrength
      uniforms.uIntakeStrength.value = options.intakeStrength
    }
    if (options.intakeStartColor !== undefined) {
      currentOptions.intakeStartColor = options.intakeStartColor
      uniforms.uIntakeStartColor.value.set(options.intakeStartColor)
    }
    if (options.intakeEndColor !== undefined) {
      currentOptions.intakeEndColor = options.intakeEndColor
      uniforms.uIntakeEndColor.value.set(options.intakeEndColor)
    }
    if (options.intakeGradientBias !== undefined) {
      currentOptions.intakeGradientBias = options.intakeGradientBias
      uniforms.uIntakeGradientBias.value = options.intakeGradientBias
    }

    if (shouldRebuildTexture) {
      void rebuildTexture()
    }
    if (shouldRebuildGeometry) {
      rebuildGeometry()
    }
  }

  return {
    destroy: () => {
      destroyed = true
      scene.remove(mesh)
      mesh.onBeforeRender = () => {}
      mesh.geometry.dispose()
      material.dispose()
      pathTexture.dispose()
    },
    getOptions: () => ({ ...currentOptions }),
    mesh,
    resample: () => {
      void rebuildTexture()
    },
    update,
  }
}
