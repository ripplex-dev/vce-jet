import * as THREE from 'three'

const SAMPLE_COUNT = 256
const PATH_ROWS = 2
const SVG_NS = 'http://www.w3.org/2000/svg'

export type SvgIntakeFlowOptions = {
  intakeBaseDensity: number
  height: number
  intakeCoarseDensity: number
  intakeEntryFadeEnd: number
  intakeEntryFadeStart: number
  intakeCenterOffset: number
  intakeColor: string
  intakeEnd: number
  intakeFadeEnd: number
  intakeFadeStart: number
  intakeGlow: string
  intakeGlowIntensity: number
  intakeHeightScale: number
  intakeLowerPath: string
  intakeFineDensity: number
  intakeSpeed: number
  intakeStart: number
  intakeStreakStrength: number
  intakeStrength: number
  intakeUpperPath: string
  viewboxH: number
  viewboxW: number
  width: number
}

export type SvgIntakeFlowHandle = {
  destroy: () => void
  getOptions: () => SvgIntakeFlowOptions
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>
  resample: () => void
  update: (options: Partial<SvgIntakeFlowOptions>) => void
}

export const DEFAULT_SVG_INTAKE_FLOW_OPTIONS: SvgIntakeFlowOptions = {
  intakeBaseDensity: 0.34,
  height: 4.5,
  intakeCoarseDensity: 0.52,
  intakeEntryFadeEnd: 0.12,
  intakeEntryFadeStart: 0.0,
  intakeCenterOffset: 0.0,
  intakeColor: '#63a9ff',
  intakeEnd: 0.3,
  intakeFadeEnd: 1.0,
  intakeFadeStart: 0.62,
  intakeGlow: '#8fc8ff',
  intakeGlowIntensity: 0.22,
  intakeHeightScale: 1.0,
  intakeLowerPath: 'M 0 350 L 1000 350',
  intakeFineDensity: 0.2,
  intakeSpeed: 0.62,
  intakeStart: 0.0,
  intakeStreakStrength: 0.055,
  intakeStrength: 0.9,
  intakeUpperPath: 'M 0 150 L 1000 150',
  viewboxH: 500,
  viewboxW: 1000,
  width: 2.3,
}

function samplePathToArray(
  pathEl: SVGPathElement,
  row: number,
  viewboxW: number,
  viewboxH: number,
  data: Float32Array
) {
  const len = pathEl.getTotalLength()

  for (let i = 0; i < SAMPLE_COUNT; i += 1) {
    const t = i / (SAMPLE_COUNT - 1)
    const point = pathEl.getPointAtLength(len * t)
    const idx = (row * SAMPLE_COUNT + i) * 4
    data[idx + 0] = point.x / viewboxW
    data[idx + 1] = 1.0 - point.y / viewboxH
    data[idx + 2] = 0
    data[idx + 3] = 1
  }
}

function createPathTexture(
  upperPath: string,
  lowerPath: string,
  viewboxW: number,
  viewboxH: number
) {
  const data = new Float32Array(SAMPLE_COUNT * PATH_ROWS * 4)

  const svg = document.createElementNS(SVG_NS, 'svg')
  svg.setAttribute('viewBox', `0 0 ${viewboxW} ${viewboxH}`)
  svg.style.position = 'fixed'
  svg.style.left = '-9999px'
  svg.style.top = '-9999px'
  svg.style.width = '1px'
  svg.style.height = '1px'
  svg.style.opacity = '0'
  svg.style.pointerEvents = 'none'

  const upper = document.createElementNS(SVG_NS, 'path')
  upper.setAttribute('d', upperPath)
  const lower = document.createElementNS(SVG_NS, 'path')
  lower.setAttribute('d', lowerPath)

  svg.appendChild(upper)
  svg.appendChild(lower)
  document.body.appendChild(svg)

  try {
    samplePathToArray(upper, 0, viewboxW, viewboxH, data)
    samplePathToArray(lower, 1, viewboxW, viewboxH, data)
  } finally {
    document.body.removeChild(svg)
  }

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
  uniform vec3 uIntakeColor;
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
    float regionMask = rangeGate(uv.x, uIntakeStart, uIntakeEnd, 0.035);
    float channelMask = 1.0 - smoothstep(0.62, 1.0, nY);
    float entryFade = smoothstep(uIntakeEntryFadeStart, uIntakeEntryFadeEnd, x);
    float endFade = 1.0 - smoothstep(uIntakeFadeStart, uIntakeFadeEnd, x);
    float mask = channelMask * regionMask * entryFade * endFade;
    float along = x;
    float across = localY / max(width, 0.001);

    float coarse = fbm(vec2(along * 4.2 - t * uIntakeSpeed * 1.8, across * 3.5));
    float fine = fbm(vec2(along * 12.0 - t * uIntakeSpeed * 3.0 + 2.0, across * 8.5));
    float streak = 1.0 + sin(along * 38.0 - t * 5.0) * uIntakeStreakStrength * exp(-across * across * 1.8);
    float body = mask * (uIntakeBaseDensity + coarse * uIntakeCoarseDensity + fine * uIntakeFineDensity) * streak * uIntakeStrength;

    float haloNY = abs(localY) / max(width * 1.85, 0.001);
    float haloEndFade = 1.0 - smoothstep(max(uIntakeFadeStart - 0.10, 0.0), uIntakeFadeEnd, x);
    float halo = (1.0 - smoothstep(0.55, 1.0, haloNY)) * regionMask * entryFade * haloEndFade * uIntakeGlowIntensity;

    return uIntakeGlow * halo * 0.32 + uIntakeColor * body * 0.36;
  }

  void main() {
    vec3 col = renderIntake(vUv, uTime);
    gl_FragColor = vec4(col, 1.0);
  }
`

export function createSvgIntakeFlow(
  scene: THREE.Scene,
  initialOptions: Partial<SvgIntakeFlowOptions> = {}
): SvgIntakeFlowHandle {
  const currentOptions: SvgIntakeFlowOptions = {
    ...DEFAULT_SVG_INTAKE_FLOW_OPTIONS,
    ...initialOptions,
  }

  let pathTexture = createPathTexture(
    currentOptions.intakeUpperPath,
    currentOptions.intakeLowerPath,
    currentOptions.viewboxW,
    currentOptions.viewboxH
  )

  const uniforms = {
    uTime: { value: 0 },
    uPathTex: { value: pathTexture },
    uIntakeBaseDensity: { value: currentOptions.intakeBaseDensity },
    uIntakeCenterOffset: { value: currentOptions.intakeCenterOffset },
    uIntakeColor: { value: new THREE.Color(currentOptions.intakeColor) },
    uIntakeCoarseDensity: { value: currentOptions.intakeCoarseDensity },
    uIntakeEnd: { value: currentOptions.intakeEnd },
    uIntakeEntryFadeEnd: { value: currentOptions.intakeEntryFadeEnd },
    uIntakeEntryFadeStart: { value: currentOptions.intakeEntryFadeStart },
    uIntakeFadeEnd: { value: currentOptions.intakeFadeEnd },
    uIntakeFadeStart: { value: currentOptions.intakeFadeStart },
    uIntakeGlow: { value: new THREE.Color(currentOptions.intakeGlow) },
    uIntakeGlowIntensity: { value: currentOptions.intakeGlowIntensity },
    uIntakeHeightScale: { value: currentOptions.intakeHeightScale },
    uIntakeFineDensity: { value: currentOptions.intakeFineDensity },
    uIntakeSpeed: { value: currentOptions.intakeSpeed },
    uIntakeStart: { value: currentOptions.intakeStart },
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

  const rebuildGeometry = () => {
    mesh.geometry.dispose()
    mesh.geometry = new THREE.PlaneGeometry(currentOptions.width, currentOptions.height)
  }

  const rebuildTexture = () => {
    const nextTexture = createPathTexture(
      currentOptions.intakeUpperPath,
      currentOptions.intakeLowerPath,
      currentOptions.viewboxW,
      currentOptions.viewboxH
    )
    pathTexture.dispose()
    pathTexture = nextTexture
    uniforms.uPathTex.value = nextTexture
  }

  const geometry = new THREE.PlaneGeometry(currentOptions.width, currentOptions.height)
  const mesh = new THREE.Mesh(geometry, material)
  mesh.onBeforeRender = () => {
    uniforms.uTime.value = performance.now() * 0.001
  }
  scene.add(mesh)

  const update = (options: Partial<SvgIntakeFlowOptions>) => {
    let shouldRebuildGeometry = false
    let shouldRebuildTexture = false

    if (options.width !== undefined && options.width !== currentOptions.width) {
      currentOptions.width = options.width
      shouldRebuildGeometry = true
    }
    if (options.height !== undefined && options.height !== currentOptions.height) {
      currentOptions.height = options.height
      shouldRebuildGeometry = true
    }

    if (options.viewboxW !== undefined && options.viewboxW !== currentOptions.viewboxW) {
      currentOptions.viewboxW = options.viewboxW
      shouldRebuildTexture = true
    }
    if (options.viewboxH !== undefined && options.viewboxH !== currentOptions.viewboxH) {
      currentOptions.viewboxH = options.viewboxH
      shouldRebuildTexture = true
    }
    if (options.intakeUpperPath !== undefined && options.intakeUpperPath !== currentOptions.intakeUpperPath) {
      currentOptions.intakeUpperPath = options.intakeUpperPath
      shouldRebuildTexture = true
    }
    if (options.intakeLowerPath !== undefined && options.intakeLowerPath !== currentOptions.intakeLowerPath) {
      currentOptions.intakeLowerPath = options.intakeLowerPath
      shouldRebuildTexture = true
    }

    if (options.intakeStart !== undefined) {
      currentOptions.intakeStart = options.intakeStart
      uniforms.uIntakeStart.value = options.intakeStart
    }
    if (options.intakeEnd !== undefined) {
      currentOptions.intakeEnd = options.intakeEnd
      uniforms.uIntakeEnd.value = options.intakeEnd
    }
    if (options.intakeEntryFadeStart !== undefined) {
      currentOptions.intakeEntryFadeStart = options.intakeEntryFadeStart
      uniforms.uIntakeEntryFadeStart.value = options.intakeEntryFadeStart
    }
    if (options.intakeEntryFadeEnd !== undefined) {
      currentOptions.intakeEntryFadeEnd = options.intakeEntryFadeEnd
      uniforms.uIntakeEntryFadeEnd.value = options.intakeEntryFadeEnd
    }
    if (options.intakeHeightScale !== undefined) {
      currentOptions.intakeHeightScale = options.intakeHeightScale
      uniforms.uIntakeHeightScale.value = options.intakeHeightScale
    }
    if (options.intakeCenterOffset !== undefined) {
      currentOptions.intakeCenterOffset = options.intakeCenterOffset
      uniforms.uIntakeCenterOffset.value = options.intakeCenterOffset
    }
    if (options.intakeBaseDensity !== undefined) {
      currentOptions.intakeBaseDensity = options.intakeBaseDensity
      uniforms.uIntakeBaseDensity.value = options.intakeBaseDensity
    }
    if (options.intakeCoarseDensity !== undefined) {
      currentOptions.intakeCoarseDensity = options.intakeCoarseDensity
      uniforms.uIntakeCoarseDensity.value = options.intakeCoarseDensity
    }
    if (options.intakeFineDensity !== undefined) {
      currentOptions.intakeFineDensity = options.intakeFineDensity
      uniforms.uIntakeFineDensity.value = options.intakeFineDensity
    }
    if (options.intakeStreakStrength !== undefined) {
      currentOptions.intakeStreakStrength = options.intakeStreakStrength
      uniforms.uIntakeStreakStrength.value = options.intakeStreakStrength
    }
    if (options.intakeStrength !== undefined) {
      currentOptions.intakeStrength = options.intakeStrength
      uniforms.uIntakeStrength.value = options.intakeStrength
    }
    if (options.intakeSpeed !== undefined) {
      currentOptions.intakeSpeed = options.intakeSpeed
      uniforms.uIntakeSpeed.value = options.intakeSpeed
    }
    if (options.intakeFadeStart !== undefined) {
      currentOptions.intakeFadeStart = options.intakeFadeStart
      uniforms.uIntakeFadeStart.value = options.intakeFadeStart
    }
    if (options.intakeFadeEnd !== undefined) {
      currentOptions.intakeFadeEnd = options.intakeFadeEnd
      uniforms.uIntakeFadeEnd.value = options.intakeFadeEnd
    }
    if (options.intakeColor !== undefined) {
      currentOptions.intakeColor = options.intakeColor
      uniforms.uIntakeColor.value.set(options.intakeColor)
    }
    if (options.intakeGlow !== undefined) {
      currentOptions.intakeGlow = options.intakeGlow
      uniforms.uIntakeGlow.value.set(options.intakeGlow)
    }
    if (options.intakeGlowIntensity !== undefined) {
      currentOptions.intakeGlowIntensity = options.intakeGlowIntensity
      uniforms.uIntakeGlowIntensity.value = options.intakeGlowIntensity
    }

    if (shouldRebuildTexture) {
      rebuildTexture()
    }
    if (shouldRebuildGeometry) {
      rebuildGeometry()
    }
  }

  return {
    getOptions: () => ({ ...currentOptions }),
    mesh,
    update,
    resample: rebuildTexture,
    destroy: () => {
      scene.remove(mesh)
      mesh.onBeforeRender = () => {}
      mesh.geometry.dispose()
      material.dispose()
      pathTexture.dispose()
    },
  }
}
