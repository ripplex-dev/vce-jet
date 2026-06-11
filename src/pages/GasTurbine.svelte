<script lang="ts">
  import { onMount } from 'svelte'
  import GUI from 'lil-gui'
  import BaseNodeScene from '../lib/base3dscene/BaseNodeScene.svelte'
  import type { BaseSceneContext, BaseSceneFrame, BaseSceneSetup } from '../lib/base3dscene/types'
  import { createSvgPlane, type SvgPlaneHandle } from '../lib/features/createSvgPlane'
  import {
    applyJetTailGuiState,
    bindJetTailGui,
    DEFAULT_JET_TAIL_GUI_STATE,
    type JetTailGuiState,
  } from '../lib/features/createJetTailGui'
  import { createJetTail, type JetTailHandle } from '../lib/features/createJetTail'
  import {
    createSvgInternalFlow,
    DEFAULT_SVG_INTERNAL_FLOW_OPTIONS,
    type SvgInternalFlowHandle,
  } from '../lib/features/createSvgInternalFlow'
  import {
    applySvgIntakeFlowGuiState,
    bindSvgIntakeFlowGui,
    DEFAULT_SVG_INTAKE_FLOW_GUI_STATE,
    type SvgIntakeFlowGuiState,
  } from '../lib/features/createSvgIntakeFlowGui'
  import {
    createSvgIntakeFlow,
    type SvgIntakeFlowHandle,
  } from '../lib/features/createSvgIntakeFlow'
  import {
    applySvgGradientIntakeFlowGuiState,
    bindSvgGradientIntakeFlowGui,
    DEFAULT_SVG_GRADIENT_INTAKE_FLOW_GUI_STATE,
    type SvgGradientIntakeFlowGuiState,
  } from '../lib/features/createSvgGradientIntakeFlowGui'
  import {
    createSvgGradientIntakeFlow,
    DEFAULT_SVG_GRADIENT_INTAKE_FLOW_OPTIONS,
    type SvgGradientIntakeFlowHandle,
  } from '../lib/features/createSvgGradientIntakeFlow'

  const STORAGE_KEY = 'gas-turbine-seam-blend-v15-controls'
  const ENGINE_PLANE_HEIGHT = 4
  const ENGINE_PLANE_WIDTH = ENGINE_PLANE_HEIGHT * (1459 / 360)
  const ENGINE_WORLD_UNITS_PER_SOURCE_UNIT = ENGINE_PLANE_WIDTH / 1459
  const NO_SELECTOR = '[data-flow-missing="true"]'

  let svgPlane: SvgPlaneHandle | undefined
  let intakeFlow: SvgIntakeFlowHandle | undefined
  let gradientIntakeFlow: SvgGradientIntakeFlowHandle | undefined
  let topColdFlow: SvgInternalFlowHandle | undefined
  let bottomColdFlow: SvgInternalFlowHandle | undefined
  let topHotFlow: SvgInternalFlowHandle | undefined
  let bottomHotFlow: SvgInternalFlowHandle | undefined
  let thermalBridge: ThermalBridgeHandle | undefined
  let exhaustBridge: ThermalBridgeHandle | undefined
  let jetTail: JetTailHandle | undefined

  type ChannelFlowState = {
    x: number
    y: number
    z: number
  }

  type MirroredChannelFlowState = {
    x: number
    yOffset: number
    z: number
  }

  type FlowVisualState = MirroredChannelFlowState & {
    axialTextureFrequency: number
    axialTextureStrength: number
    baseColor: string
    brightness: number
    coreWidth: number
    filamentStrength: number
    flowBend: number
    flowSpeed: number
    glowColor: string
    glowIntensity: number
    glowWidth: number
    highlightColor: string
    layerStrength: number
    layerThickness: number
    microScaleX: number
    microScaleY: number
    microSpeed: number
    microTextureStrength: number
    opacity: number
    shimmer: number
    volumeFlowScale: number
    volumeStrength: number
    volumeTextureStrength: number
    wallSlowdown: number
  }

  type ThermalBridgeHandle = {
    destroy: () => void
    mesh: InstanceType<typeof import('three').Mesh>
  }

  const createThermalBridge = (ctx: BaseSceneContext): ThermalBridgeHandle => {
    const { THREE } = ctx
    const uniforms = {
      uBaseColor: { value: new THREE.Color('#ff7b35') },
      uCoreColor: { value: new THREE.Color('#ffd29a') },
      uGlowColor: { value: new THREE.Color('#ff4b35') },
      uTime: { value: 0 },
    }

    const material = new THREE.ShaderMaterial({
      blending: THREE.AdditiveBlending,
      depthTest: false,
      depthWrite: false,
      fragmentShader: `
        precision highp float;

        varying vec2 vUv;

        uniform vec3 uBaseColor;
        uniform vec3 uCoreColor;
        uniform vec3 uGlowColor;
        uniform float uTime;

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

        float softBand(float y, float center, float width) {
          float d = y - center;
          return exp(-(d * d) / max(width * width, 0.0001));
        }

        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float x = vUv.x;
          float t = uTime;

          float entry = smoothstep(0.04, 0.24, x);
          float exit = 1.0 - smoothstep(0.68, 0.96, x);
          float axial = entry * exit;

          float upperHandoff = softBand(p.y, 0.48, 0.24);
          float lowerHandoff = softBand(p.y, -0.48, 0.24);
          float centerHeat = softBand(p.y, 0.0, 0.42) * 0.2;
          float vertical = upperHandoff * 0.38 + lowerHandoff * 0.38 + centerHeat;

          float axialFocus =
            smoothstep(0.16, 0.36, x) *
            (1.0 - smoothstep(0.58, 0.88, x));
          float flowNoise = noise(vec2(x * 8.5 - t * 1.25, p.y * 3.6));
          float fineNoise = noise(vec2(x * 22.0 - t * 2.7, p.y * 8.0 + 3.1));
          float texture = 0.78 + flowNoise * 0.18 + fineNoise * 0.08;

          float strength = vertical * axial * axialFocus * texture * 0.055;
          float core = softBand(p.y, 0.0, 0.30) * axialFocus * axial * 0.018;
          vec3 color = uBaseColor * strength + uCoreColor * core + uGlowColor * strength * 0.18;

          gl_FragColor = vec4(color, max(strength, core));
        }
      `,
      transparent: true,
      uniforms,
      vertexShader: `
        varying vec2 vUv;

        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
    })

    const geometry = new THREE.PlaneGeometry(2.55, 1.62)
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.set(0.55, -0.02, 0.004)
    mesh.renderOrder = 1
    mesh.onBeforeRender = () => {
      uniforms.uTime.value = performance.now() * 0.001
    }
    ctx.scene.add(mesh)

    return {
      mesh,
      destroy: () => {
        ctx.scene.remove(mesh)
        geometry.dispose()
        material.dispose()
      },
    }
  }

  const createExhaustBridge = (ctx: BaseSceneContext): ThermalBridgeHandle => {
    const { THREE } = ctx
    const uniforms = {
      uBaseColor: { value: new THREE.Color('#ff7b35') },
      uCoreColor: { value: new THREE.Color('#ffd29a') },
      uGlowColor: { value: new THREE.Color('#ff4b35') },
      uTime: { value: 0 },
    }

    const material = new THREE.ShaderMaterial({
      blending: THREE.AdditiveBlending,
      depthTest: false,
      depthWrite: false,
      fragmentShader: `
        precision highp float;

        varying vec2 vUv;

        uniform vec3 uBaseColor;
        uniform vec3 uCoreColor;
        uniform vec3 uGlowColor;
        uniform float uTime;

        float hash(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 19.19);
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

        float softBand(float y, float center, float width) {
          float d = y - center;
          return exp(-(d * d) / max(width * width, 0.0001));
        }

        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float x = vUv.x;
          float t = uTime;

          float axial =
            smoothstep(0.03, 0.20, x) *
            (1.0 - smoothstep(0.74, 1.0, x));
          float nozzlePull =
            smoothstep(0.22, 0.48, x) *
            (1.0 - smoothstep(0.78, 1.0, x));

          float upperBlend = softBand(p.y, 0.44, 0.29);
          float lowerBlend = softBand(p.y, -0.44, 0.29);
          float centerGuard = 1.0 - softBand(p.y, 0.0, 0.26) * 0.36;
          float sideBlend = (upperBlend + lowerBlend) * centerGuard;

          float flowNoise = noise(vec2(x * 7.5 - t * 1.35, p.y * 3.2));
          float streakNoise = noise(vec2(x * 22.0 - t * 3.2, p.y * 7.0 + 2.4));
          float texture = 0.76 + flowNoise * 0.18 + streakNoise * 0.08;

          float strength = sideBlend * axial * nozzlePull * texture * 0.075;
          float innerWarmth = softBand(p.y, 0.0, 0.50) * axial * nozzlePull * 0.02;
          vec3 color =
            uBaseColor * strength +
            uGlowColor * strength * 0.20 +
            uCoreColor * innerWarmth;

          gl_FragColor = vec4(color, max(strength, innerWarmth));
        }
      `,
      transparent: true,
      uniforms,
      vertexShader: `
        varying vec2 vUv;

        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
    })

    const geometry = new THREE.PlaneGeometry(3.15, 2.08)
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.set(2.2, -0.02, 0.006)
    mesh.renderOrder = 1
    mesh.onBeforeRender = () => {
      uniforms.uTime.value = performance.now() * 0.001
    }
    ctx.scene.add(mesh)

    return {
      mesh,
      destroy: () => {
        ctx.scene.remove(mesh)
        geometry.dispose()
        material.dispose()
      },
    }
  }

  const topColdFlowPathConfig = {
    coldTopLower: {
      selector: '#cold_top_upper_2',
      svgUrl: '/cold_upper_path.svg',
    },
    coldTopUpper: {
      selector: '#cold_top_upper',
      svgUrl: '/cold_upper_path.svg',
    },
  } as const

  const bottomColdFlowPathConfig = {
    coldTopLower: {
      selector: '#cold_top_upper_2',
      svgUrl: '/cold_lower_path.svg',
    },
    coldTopUpper: {
      selector: '#cold_top_upper',
      svgUrl: '/cold_lower_path.svg',
    },
  } as const

  const topHotFlowPathConfig = {
    warmTopLower: {
      selector: '#warm_top_lower',
      svgUrl: '/hot_upper_path.svg',
    },
    warmTopUpper: {
      selector: '#cold_top_lower',
      svgUrl: '/hot_upper_path.svg',
    },
  } as const

  const bottomHotFlowPathConfig = {
    warmBottomLower: {
      selector: '#warm_top_lower',
      svgUrl: '/hot_lower_path.svg',
    },
    warmBottomUpper: {
      selector: '#cold_top_lower',
      svgUrl: '/hot_lower_path.svg',
    },
  } as const

  const intakePathConfig = {
    lowerPathIndex: 1,
    svgUrl: '/intake_insider.svg',
    upperPathIndex: 0,
  } as const

  const readPersistedState = () => {
    if (typeof localStorage === 'undefined') {
      return null
    }

    const parseState = (rawValue: string | null) => {
      if (!rawValue) {
        return null
      }

      try {
        return JSON.parse(rawValue) as {
          gradientIntakeFlow?: Partial<SvgGradientIntakeFlowGuiState>
          coldFlow?: Partial<FlowVisualState>
          hotFlow?: Partial<FlowVisualState>
          intakeFlow?: Partial<SvgIntakeFlowGuiState>
          jetTail?: Partial<JetTailGuiState>
          topColdFlow?: Partial<ChannelFlowState>
          bottomColdFlow?: Partial<ChannelFlowState>
          topHotFlow?: Partial<ChannelFlowState>
          bottomHotFlow?: Partial<ChannelFlowState>
        }
      } catch {
        return null
      }
    }

    return parseState(localStorage.getItem(STORAGE_KEY))
  }

  const persistState = () => {
    if (typeof localStorage === 'undefined') {
      return
    }

    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        gradientIntakeFlow: gradientIntakeState,
        coldFlow: coldFlowVisualState,
        hotFlow: hotFlowVisualState,
        intakeFlow: intakeState,
        jetTail: jetTailState,
      })
    )
  }

  const persistedState = readPersistedState()

  const baseIntakeState: SvgIntakeFlowGuiState = {
    ...DEFAULT_SVG_INTAKE_FLOW_GUI_STATE,
    intakeBaseDensity: 0.381,
    intakeCenterOffset: 0,
    intakeCoarseDensity: 0.52,
    intakeColor: '#63a9ff',
    intakeEnd: 0.373,
    intakeEntryFadeEnd: 0.411,
    intakeEntryFadeStart: 0,
    intakeFadeEnd: 1,
    intakeFadeStart: 0.62,
    intakeFineDensity: 0.2,
    intakeGlow: '#8fc8ff',
    intakeGlowIntensity: 0.18,
    intakeHeightScale: 1,
    intakeLowerPath: 'M 0 350 L 1000 350',
    intakeSpeed: 3,
    intakeStart: 0,
    intakeStreakStrength: 0.055,
    intakeStrength: 1.196,
    intakeUpperPath: 'M 0 150 L 1000 150',
    renderOrder: 10,
    viewboxH: 500,
    viewboxW: 1000,
    width: 17.52,
    height: 11.7,
    x: -0.28,
    y: 0.02,
    z: 0.02,
  }

  const baseGradientIntakeState: SvgGradientIntakeFlowGuiState = {
    ...DEFAULT_SVG_GRADIENT_INTAKE_FLOW_GUI_STATE,
    intakeBaseDensity: 0.3,
    intakeCenterOffset: 0,
    intakeCoarseDensity: 0.5,
    intakeEnd: 0.648,
    intakeEndColor: '#8a300e',
    intakeEntryFadeEnd: 0.228,
    intakeEntryFadeStart: 0,
    intakeFadeEnd: 1,
    intakeFadeStart: 0.831,
    intakeFineDensity: 0.15,
    intakeGlow: '#ff6a27',
    intakeGlowIntensity: 0.296,
    intakeGradientBias: 2.149,
    intakeHeightScale: 1.08,
    intakeMidColor: '#ff942f',
    intakeMidPosition: 0.434,
    intakeSpeed: 3,
    intakeStart: 0,
    intakeStartColor: '#ffd36b',
    intakeStreakStrength: 0.022,
    intakeStrength: 0.9,
    renderOrder: 10,
    x: 0.75,
    y: -0.06,
    z: -0.02,
  }

  const baseJetTailState: JetTailGuiState = {
    ...DEFAULT_JET_TAIL_GUI_STATE,
    coreWidth: 0.12,
    distortionStrength: 0.008,
    flowStrength: 2,
    glowBreath: 2,
    height: 8.2,
    outerWidth: 0.19,
    outletFadeStart: 0.78,
    plumeLength: 2.92,
    renderOrder: 0,
    speed: 6.67,
    tailSoftness: 0.98,
    taperEnd: 1,
    taperStart: 0.48,
    thrust: 2,
    turbulence: 0.36,
    width: 12.35,
    x: 5.975,
    y: 0,
    z: 0,
  }

  const baseTopColdFlowState: ChannelFlowState = {
    x: -0.689,
    y: 1.581,
    z: 0,
  }

  const baseBottomColdFlowState: ChannelFlowState = {
    x: -0.689,
    y: -1.581,
    z: 0,
  }

  const baseTopHotFlowState: ChannelFlowState = {
    x: -0.351,
    y: 1.181,
    z: 0.014,
  }

  const baseBottomHotFlowState: ChannelFlowState = {
    x: -0.351,
    y: -1.181,
    z: 0.014,
  }

  const createBaseFlowVisualState = (
    mirroredState: MirroredChannelFlowState,
    variant: 'cold' | 'warm'
  ): FlowVisualState => ({
    ...mirroredState,
    axialTextureFrequency: DEFAULT_SVG_INTERNAL_FLOW_OPTIONS.axialTextureFrequency,
    axialTextureStrength: DEFAULT_SVG_INTERNAL_FLOW_OPTIONS.axialTextureStrength,
    baseColor:
      variant === 'cold'
        ? DEFAULT_SVG_INTERNAL_FLOW_OPTIONS.coldBase
        : DEFAULT_SVG_INTERNAL_FLOW_OPTIONS.warmBase,
    brightness:
      variant === 'cold'
        ? DEFAULT_SVG_INTERNAL_FLOW_OPTIONS.coldBrightness
        : DEFAULT_SVG_INTERNAL_FLOW_OPTIONS.warmBrightness,
    coreWidth: DEFAULT_SVG_INTERNAL_FLOW_OPTIONS.coreWidth,
    filamentStrength: DEFAULT_SVG_INTERNAL_FLOW_OPTIONS.filamentStrength,
    flowBend: DEFAULT_SVG_INTERNAL_FLOW_OPTIONS.flowBend,
    flowSpeed: DEFAULT_SVG_INTERNAL_FLOW_OPTIONS.flowSpeed,
    glowColor:
      variant === 'cold'
        ? DEFAULT_SVG_INTERNAL_FLOW_OPTIONS.coldGlow
        : DEFAULT_SVG_INTERNAL_FLOW_OPTIONS.warmGlow,
    glowIntensity:
      variant === 'cold'
        ? DEFAULT_SVG_INTERNAL_FLOW_OPTIONS.coldGlowIntensity
        : DEFAULT_SVG_INTERNAL_FLOW_OPTIONS.warmGlowIntensity,
    glowWidth:
      variant === 'cold'
        ? DEFAULT_SVG_INTERNAL_FLOW_OPTIONS.coldGlowWidth
        : DEFAULT_SVG_INTERNAL_FLOW_OPTIONS.warmGlowWidth,
    highlightColor:
      variant === 'cold'
        ? DEFAULT_SVG_INTERNAL_FLOW_OPTIONS.coldHighlight
        : DEFAULT_SVG_INTERNAL_FLOW_OPTIONS.warmHighlight,
    layerStrength: DEFAULT_SVG_INTERNAL_FLOW_OPTIONS.layerStrength,
    layerThickness: DEFAULT_SVG_INTERNAL_FLOW_OPTIONS.layerThickness,
    microScaleX: DEFAULT_SVG_INTERNAL_FLOW_OPTIONS.microScaleX,
    microScaleY: DEFAULT_SVG_INTERNAL_FLOW_OPTIONS.microScaleY,
    microSpeed: DEFAULT_SVG_INTERNAL_FLOW_OPTIONS.microSpeed,
    microTextureStrength: DEFAULT_SVG_INTERNAL_FLOW_OPTIONS.microTextureStrength,
    opacity:
      variant === 'cold'
        ? DEFAULT_SVG_INTERNAL_FLOW_OPTIONS.coldOpacity
        : DEFAULT_SVG_INTERNAL_FLOW_OPTIONS.warmOpacity,
    shimmer: DEFAULT_SVG_INTERNAL_FLOW_OPTIONS.shimmer,
    volumeFlowScale: DEFAULT_SVG_INTERNAL_FLOW_OPTIONS.volumeFlowScale,
    volumeStrength: DEFAULT_SVG_INTERNAL_FLOW_OPTIONS.volumeStrength,
    volumeTextureStrength: DEFAULT_SVG_INTERNAL_FLOW_OPTIONS.volumeTextureStrength,
    wallSlowdown: DEFAULT_SVG_INTERNAL_FLOW_OPTIONS.wallSlowdown,
  })

  const deriveMirroredState = ({
    bottomState,
    fallbackTopState,
    persistedPairState,
    persistedTopState,
  }: {
    bottomState: ChannelFlowState
    fallbackTopState: ChannelFlowState
    persistedPairState?: Partial<FlowVisualState>
    persistedTopState?: Partial<ChannelFlowState>
  }): MirroredChannelFlowState => ({
    x: persistedPairState?.x ?? persistedTopState?.x ?? fallbackTopState.x,
    yOffset:
      persistedPairState?.yOffset ?? Math.abs(persistedTopState?.y ?? fallbackTopState.y),
    z: persistedPairState?.z ?? persistedTopState?.z ?? bottomState.z,
  })

  const intakeState: SvgIntakeFlowGuiState = {
    ...baseIntakeState,
    ...persistedState?.intakeFlow,
  }

  const gradientIntakeState: SvgGradientIntakeFlowGuiState = {
    ...baseGradientIntakeState,
    ...persistedState?.gradientIntakeFlow,
  }

  const storedJetTail = persistedState?.jetTail

  const jetTailState: JetTailGuiState = {
    coolingStrength: storedJetTail?.coolingStrength ?? baseJetTailState.coolingStrength,
    coreBlendEnd: storedJetTail?.coreBlendEnd ?? baseJetTailState.coreBlendEnd,
    coreBlendStart: storedJetTail?.coreBlendStart ?? baseJetTailState.coreBlendStart,
    coreCoolColor: storedJetTail?.coreCoolColor ?? baseJetTailState.coreCoolColor,
    coreHotColor: storedJetTail?.coreHotColor ?? baseJetTailState.coreHotColor,
    coreIntensity: storedJetTail?.coreIntensity ?? baseJetTailState.coreIntensity,
    coreWidth: storedJetTail?.coreWidth ?? baseJetTailState.coreWidth,
    distortionStrength: storedJetTail?.distortionStrength ?? baseJetTailState.distortionStrength,
    flowStrength: storedJetTail?.flowStrength ?? baseJetTailState.flowStrength,
    glowBreath: storedJetTail?.glowBreath ?? baseJetTailState.glowBreath,
    handoffEnd: storedJetTail?.handoffEnd ?? baseJetTailState.handoffEnd,
    handoffStart: storedJetTail?.handoffStart ?? baseJetTailState.handoffStart,
    height: storedJetTail?.height ?? baseJetTailState.height,
    inletEnergy: storedJetTail?.inletEnergy ?? baseJetTailState.inletEnergy,
    outerBlendEnd: storedJetTail?.outerBlendEnd ?? baseJetTailState.outerBlendEnd,
    outerBlendStart: storedJetTail?.outerBlendStart ?? baseJetTailState.outerBlendStart,
    outerCoolColor: storedJetTail?.outerCoolColor ?? baseJetTailState.outerCoolColor,
    outerHotColor: storedJetTail?.outerHotColor ?? baseJetTailState.outerHotColor,
    outerIntensity: storedJetTail?.outerIntensity ?? baseJetTailState.outerIntensity,
    outerWidth: storedJetTail?.outerWidth ?? baseJetTailState.outerWidth,
    outletFadeStart: storedJetTail?.outletFadeStart ?? baseJetTailState.outletFadeStart,
    plumeLength: storedJetTail?.plumeLength ?? baseJetTailState.plumeLength,
    renderOrder: storedJetTail?.renderOrder ?? baseJetTailState.renderOrder,
    sourcePosition: storedJetTail?.sourcePosition ?? baseJetTailState.sourcePosition,
    speed: storedJetTail?.speed ?? baseJetTailState.speed,
    tailSoftness: storedJetTail?.tailSoftness ?? baseJetTailState.tailSoftness,
    taperEnd: storedJetTail?.taperEnd ?? baseJetTailState.taperEnd,
    taperStart: storedJetTail?.taperStart ?? baseJetTailState.taperStart,
    temperatureFadeEnd:
      storedJetTail?.temperatureFadeEnd ?? baseJetTailState.temperatureFadeEnd,
    temperatureFadeStart:
      storedJetTail?.temperatureFadeStart ?? baseJetTailState.temperatureFadeStart,
    thrust: storedJetTail?.thrust ?? baseJetTailState.thrust,
    turbulence: storedJetTail?.turbulence ?? baseJetTailState.turbulence,
    width: storedJetTail?.width ?? baseJetTailState.width,
    x: storedJetTail?.x ?? baseJetTailState.x,
    y: storedJetTail?.y ?? baseJetTailState.y,
    z: storedJetTail?.z ?? baseJetTailState.z,
  }

  const topColdFlowState: ChannelFlowState = {
    ...baseTopColdFlowState,
    ...persistedState?.topColdFlow,
  }

  const bottomColdFlowState: ChannelFlowState = {
    ...baseBottomColdFlowState,
    ...persistedState?.bottomColdFlow,
  }

  const topHotFlowState: ChannelFlowState = {
    ...baseTopHotFlowState,
    ...persistedState?.topHotFlow,
  }

  const bottomHotFlowState: ChannelFlowState = {
    ...baseBottomHotFlowState,
    ...persistedState?.bottomHotFlow,
  }

  const coldFlowState = deriveMirroredState({
    bottomState: baseBottomColdFlowState,
    fallbackTopState: baseTopColdFlowState,
    persistedPairState: persistedState?.coldFlow,
    persistedTopState: persistedState?.topColdFlow,
  })

  const hotFlowState = deriveMirroredState({
    bottomState: baseBottomHotFlowState,
    fallbackTopState: baseTopHotFlowState,
    persistedPairState: persistedState?.hotFlow,
    persistedTopState: persistedState?.topHotFlow,
  })

  const baseColdFlowVisualDefaults: Partial<FlowVisualState> = {
    axialTextureFrequency: 20.02,
    axialTextureStrength: 0.38,
    baseColor: '#4f8fcd',
    brightness: 1.04,
    coreWidth: 0.672,
    filamentStrength: 0.38,
    flowBend: 0.1,
    flowSpeed: 4,
    glowColor: '#8fc8ff',
    glowIntensity: 0.27,
    glowWidth: 0.9,
    highlightColor: '#c7e8ff',
    layerStrength: 0.68,
    layerThickness: 0.42,
    microScaleX: 40,
    microScaleY: 12,
    microSpeed: 4,
    microTextureStrength: 0.42,
    opacity: 0.64,
    shimmer: 0.12,
    volumeFlowScale: 7.6,
    volumeStrength: 0.72,
    volumeTextureStrength: 0.82,
    wallSlowdown: 0.38,
  }

  const baseHotFlowVisualDefaults: Partial<FlowVisualState> = {
    axialTextureFrequency: 30.21,
    axialTextureStrength: 0.5,
    baseColor: '#ff7b35',
    brightness: 0.92,
    coreWidth: 0.78,
    filamentStrength: 0.24,
    flowBend: 0.168,
    flowSpeed: 4,
    glowColor: '#ff4b35',
    glowIntensity: 0.16,
    glowWidth: 0.914,
    highlightColor: '#ffd29a',
    layerStrength: 0.58,
    layerThickness: 0.48,
    microScaleX: 40,
    microScaleY: 12,
    microSpeed: 1.25,
    microTextureStrength: 0.265,
    opacity: 0.62,
    shimmer: 0.06,
    volumeFlowScale: 5.2,
    volumeStrength: 0.42,
    volumeTextureStrength: 0.52,
    wallSlowdown: 1,
  }

  const coldFlowVisualState: FlowVisualState = {
    ...createBaseFlowVisualState(coldFlowState, 'cold'),
    ...baseColdFlowVisualDefaults,
    ...persistedState?.coldFlow,
  }

  const migratedHotFlowDefaults =
    persistedState?.hotFlow?.filamentStrength === undefined
      ? {
          filamentStrength:
            baseHotFlowVisualDefaults.filamentStrength ??
            DEFAULT_SVG_INTERNAL_FLOW_OPTIONS.filamentStrength,
          volumeFlowScale:
            baseHotFlowVisualDefaults.volumeFlowScale ??
            DEFAULT_SVG_INTERNAL_FLOW_OPTIONS.volumeFlowScale,
          volumeStrength:
            baseHotFlowVisualDefaults.volumeStrength ??
            DEFAULT_SVG_INTERNAL_FLOW_OPTIONS.volumeStrength,
          volumeTextureStrength:
            baseHotFlowVisualDefaults.volumeTextureStrength ??
            DEFAULT_SVG_INTERNAL_FLOW_OPTIONS.volumeTextureStrength,
        } satisfies Pick<
          FlowVisualState,
          'filamentStrength' | 'volumeFlowScale' | 'volumeStrength' | 'volumeTextureStrength'
        >
      : {}

  const hotFlowVisualState: FlowVisualState = {
    ...createBaseFlowVisualState(hotFlowState, 'warm'),
    ...baseHotFlowVisualDefaults,
    ...persistedState?.hotFlow,
    ...migratedHotFlowDefaults,
  }

  const applyColdFlowState = () => {
    topColdFlowState.x = coldFlowVisualState.x
    topColdFlowState.y = coldFlowVisualState.yOffset
    topColdFlowState.z = coldFlowVisualState.z
    bottomColdFlowState.x = coldFlowVisualState.x
    bottomColdFlowState.y = -coldFlowVisualState.yOffset
    bottomColdFlowState.z = coldFlowVisualState.z
    topColdFlow?.update({
      axialTextureFrequency: coldFlowVisualState.axialTextureFrequency,
      axialTextureStrength: coldFlowVisualState.axialTextureStrength,
      coldBase: coldFlowVisualState.baseColor,
      coldBrightness: coldFlowVisualState.brightness,
      coldGlow: coldFlowVisualState.glowColor,
      coldGlowIntensity: coldFlowVisualState.glowIntensity,
      coldGlowWidth: coldFlowVisualState.glowWidth,
      coldHighlight: coldFlowVisualState.highlightColor,
      coldOpacity: coldFlowVisualState.opacity,
      coreWidth: coldFlowVisualState.coreWidth,
      filamentStrength: coldFlowVisualState.filamentStrength,
      flowBend: coldFlowVisualState.flowBend,
      flowSpeed: coldFlowVisualState.flowSpeed,
      layerStrength: coldFlowVisualState.layerStrength,
      layerThickness: coldFlowVisualState.layerThickness,
      microScaleX: coldFlowVisualState.microScaleX,
      microScaleY: coldFlowVisualState.microScaleY,
      microSpeed: coldFlowVisualState.microSpeed,
      microTextureStrength: coldFlowVisualState.microTextureStrength,
      shimmer: coldFlowVisualState.shimmer,
      volumeFlowScale: coldFlowVisualState.volumeFlowScale,
      volumeStrength: coldFlowVisualState.volumeStrength,
      volumeTextureStrength: coldFlowVisualState.volumeTextureStrength,
      wallSlowdown: coldFlowVisualState.wallSlowdown,
      x: topColdFlowState.x,
      y: topColdFlowState.y,
      z: topColdFlowState.z,
    })
    bottomColdFlow?.update({
      axialTextureFrequency: coldFlowVisualState.axialTextureFrequency,
      axialTextureStrength: coldFlowVisualState.axialTextureStrength,
      coldBase: coldFlowVisualState.baseColor,
      coldBrightness: coldFlowVisualState.brightness,
      coldGlow: coldFlowVisualState.glowColor,
      coldGlowIntensity: coldFlowVisualState.glowIntensity,
      coldGlowWidth: coldFlowVisualState.glowWidth,
      coldHighlight: coldFlowVisualState.highlightColor,
      coldOpacity: coldFlowVisualState.opacity,
      coreWidth: coldFlowVisualState.coreWidth,
      filamentStrength: coldFlowVisualState.filamentStrength,
      flowBend: coldFlowVisualState.flowBend,
      flowSpeed: coldFlowVisualState.flowSpeed,
      layerStrength: coldFlowVisualState.layerStrength,
      layerThickness: coldFlowVisualState.layerThickness,
      microScaleX: coldFlowVisualState.microScaleX,
      microScaleY: coldFlowVisualState.microScaleY,
      microSpeed: coldFlowVisualState.microSpeed,
      microTextureStrength: coldFlowVisualState.microTextureStrength,
      shimmer: coldFlowVisualState.shimmer,
      volumeFlowScale: coldFlowVisualState.volumeFlowScale,
      volumeStrength: coldFlowVisualState.volumeStrength,
      volumeTextureStrength: coldFlowVisualState.volumeTextureStrength,
      wallSlowdown: coldFlowVisualState.wallSlowdown,
      x: bottomColdFlowState.x,
      y: bottomColdFlowState.y,
      z: bottomColdFlowState.z,
    })
  }

  const applyHotFlowState = () => {
    topHotFlowState.x = hotFlowVisualState.x
    topHotFlowState.y = hotFlowVisualState.yOffset
    topHotFlowState.z = hotFlowVisualState.z
    bottomHotFlowState.x = hotFlowVisualState.x
    bottomHotFlowState.y = -hotFlowVisualState.yOffset
    bottomHotFlowState.z = hotFlowVisualState.z
    topHotFlow?.update({
      axialTextureFrequency: hotFlowVisualState.axialTextureFrequency,
      axialTextureStrength: hotFlowVisualState.axialTextureStrength,
      flowBend: hotFlowVisualState.flowBend,
      flowSpeed: hotFlowVisualState.flowSpeed,
      layerStrength: hotFlowVisualState.layerStrength,
      layerThickness: hotFlowVisualState.layerThickness,
      coreWidth: hotFlowVisualState.coreWidth,
      filamentStrength: hotFlowVisualState.filamentStrength,
      microScaleX: hotFlowVisualState.microScaleX,
      microScaleY: hotFlowVisualState.microScaleY,
      microSpeed: hotFlowVisualState.microSpeed,
      microTextureStrength: hotFlowVisualState.microTextureStrength,
      shimmer: hotFlowVisualState.shimmer,
      volumeFlowScale: hotFlowVisualState.volumeFlowScale,
      volumeStrength: hotFlowVisualState.volumeStrength,
      volumeTextureStrength: hotFlowVisualState.volumeTextureStrength,
      wallSlowdown: hotFlowVisualState.wallSlowdown,
      warmBase: hotFlowVisualState.baseColor,
      warmBrightness: hotFlowVisualState.brightness,
      warmGlow: hotFlowVisualState.glowColor,
      warmGlowIntensity: hotFlowVisualState.glowIntensity,
      warmGlowWidth: hotFlowVisualState.glowWidth,
      warmHighlight: hotFlowVisualState.highlightColor,
      warmOpacity: hotFlowVisualState.opacity,
      x: topHotFlowState.x,
      y: topHotFlowState.y,
      z: topHotFlowState.z,
    })
    bottomHotFlow?.update({
      axialTextureFrequency: hotFlowVisualState.axialTextureFrequency,
      axialTextureStrength: hotFlowVisualState.axialTextureStrength,
      flowBend: hotFlowVisualState.flowBend,
      flowSpeed: hotFlowVisualState.flowSpeed,
      layerStrength: hotFlowVisualState.layerStrength,
      layerThickness: hotFlowVisualState.layerThickness,
      coreWidth: hotFlowVisualState.coreWidth,
      filamentStrength: hotFlowVisualState.filamentStrength,
      microScaleX: hotFlowVisualState.microScaleX,
      microScaleY: hotFlowVisualState.microScaleY,
      microSpeed: hotFlowVisualState.microSpeed,
      microTextureStrength: hotFlowVisualState.microTextureStrength,
      shimmer: hotFlowVisualState.shimmer,
      volumeFlowScale: hotFlowVisualState.volumeFlowScale,
      volumeStrength: hotFlowVisualState.volumeStrength,
      volumeTextureStrength: hotFlowVisualState.volumeTextureStrength,
      wallSlowdown: hotFlowVisualState.wallSlowdown,
      warmBase: hotFlowVisualState.baseColor,
      warmBrightness: hotFlowVisualState.brightness,
      warmGlow: hotFlowVisualState.glowColor,
      warmGlowIntensity: hotFlowVisualState.glowIntensity,
      warmGlowWidth: hotFlowVisualState.glowWidth,
      warmHighlight: hotFlowVisualState.highlightColor,
      warmOpacity: hotFlowVisualState.opacity,
      x: bottomHotFlowState.x,
      y: bottomHotFlowState.y,
      z: bottomHotFlowState.z,
    })
  }

  onMount(() => {
    const gui = new GUI({
      title: '燃气涡轮特效控制',
      width: 360,
    })
    gui.domElement.classList.add('engine-feature-gui')

    const intakeDefaults = structuredClone(baseIntakeState)
    const gradientIntakeDefaults = structuredClone(baseGradientIntakeState)
    const jetTailDefaults = structuredClone(baseJetTailState)
    const coldFlowDefaults = structuredClone({ ...createBaseFlowVisualState(coldFlowState, 'cold'), ...baseColdFlowVisualDefaults })
    const hotFlowDefaults = structuredClone({ ...createBaseFlowVisualState(hotFlowState, 'warm'), ...baseHotFlowVisualDefaults })

    const bindFlowGui = (folder: GUI, state: FlowVisualState, apply: () => void) => {
      const onChange = () => {
        apply()
        persistState()
      }

      const positionFolder = folder.addFolder('位置')
      positionFolder.add(state, 'x', -8, 8, 0.001).name('位置 X').onChange(onChange)
      positionFolder.add(state, 'yOffset', 0, 2, 0.001).name('Y 偏移').onChange(onChange)
      positionFolder.add(state, 'z', 0, 0.1, 0.001).name('层级 Z').onChange(onChange)
      positionFolder.close()

      const motionFolder = folder.addFolder('运动')
      motionFolder.add(state, 'flowSpeed', 0, 4, 0.001).name('流动速度').onChange(onChange)
      motionFolder
        .add(state, 'flowBend', 0, 0.5, 0.001)
        .name('弯曲跟随')
        .onChange(onChange)
      motionFolder
        .add(state, 'wallSlowdown', 0, 1, 0.001)
        .name('边壁减速')
        .onChange(onChange)
      motionFolder.close()

      const textureFolder = folder.addFolder('纹理')
      textureFolder
        .add(state, 'axialTextureFrequency', 0, 40, 0.01)
        .name('轴向频率')
        .onChange(onChange)
      textureFolder
        .add(state, 'axialTextureStrength', 0, 0.5, 0.001)
        .name('轴向强度')
        .onChange(onChange)
      textureFolder
        .add(state, 'microScaleX', 0, 40, 0.01)
        .name('微纹理 X')
        .onChange(onChange)
      textureFolder
        .add(state, 'microScaleY', 0, 12, 0.01)
        .name('微纹理 Y')
        .onChange(onChange)
      textureFolder
        .add(state, 'microSpeed', 0, 4, 0.001)
        .name('微纹理速度')
        .onChange(onChange)
      textureFolder
        .add(state, 'microTextureStrength', 0, 0.5, 0.001)
        .name('微纹理强度')
        .onChange(onChange)
      textureFolder
        .add(state, 'volumeFlowScale', 1, 20, 0.01)
        .name('空气流动尺度')
        .onChange(onChange)
      textureFolder
        .add(state, 'volumeTextureStrength', 0, 1.5, 0.001)
        .name('空气纹理')
        .onChange(onChange)
      textureFolder.add(state, 'shimmer', 0, 0.2, 0.001).name('闪烁').onChange(onChange)
      textureFolder.close()

      const densityFolder = folder.addFolder('层次')
      densityFolder
        .add(state, 'layerStrength', 0, 2, 0.001)
        .name('层强度')
        .onChange(onChange)
      densityFolder
        .add(state, 'layerThickness', 0.05, 1, 0.001)
        .name('层厚度')
        .onChange(onChange)
      densityFolder
        .add(state, 'coreWidth', 0.4, 2.5, 0.001)
        .name('内芯宽度')
        .onChange(onChange)
      densityFolder
        .add(state, 'filamentStrength', 0, 1.5, 0.001)
        .name('线状高光')
        .onChange(onChange)
      densityFolder
        .add(state, 'volumeStrength', 0, 1.5, 0.001)
        .name('空气填充')
        .onChange(onChange)
      densityFolder.add(state, 'opacity', 0, 2, 0.001).name('不透明度').onChange(onChange)
      densityFolder.close()

      const colorFolder = folder.addFolder('颜色与发光')
      colorFolder.addColor(state, 'baseColor').name('主体色').onChange(onChange)
      colorFolder.add(state, 'brightness', 0, 3, 0.001).name('亮度').onChange(onChange)
      colorFolder.addColor(state, 'highlightColor').name('高光色').onChange(onChange)
      colorFolder.addColor(state, 'glowColor').name('辉光色').onChange(onChange)
      colorFolder
        .add(state, 'glowIntensity', 0, 2, 0.001)
        .name('辉光强度')
        .onChange(onChange)
      colorFolder
        .add(state, 'glowWidth', 0.5, 4, 0.001)
        .name('辉光宽度')
        .onChange(onChange)
      colorFolder.close()

      folder.close()
    }

    const actions = {
      exportPreset: () => {
        console.log(
          'GasTurbine Preset:',
          JSON.stringify(
            {
              gradientSvgIntakeFlow: gradientIntakeState,
              coldFlow: coldFlowVisualState,
              hotFlow: hotFlowVisualState,
              svgIntakeFlow: intakeState,
              jetTail: jetTailState,
            },
            null,
            2
          )
        )
      },
      reset: () => {
        Object.assign(intakeState, intakeDefaults)
        Object.assign(gradientIntakeState, gradientIntakeDefaults)
        Object.assign(jetTailState, jetTailDefaults)
        Object.assign(coldFlowVisualState, coldFlowDefaults)
        Object.assign(hotFlowVisualState, hotFlowDefaults)
        applySvgIntakeFlowGuiState(intakeFlow, intakeState)
        applySvgGradientIntakeFlowGuiState(gradientIntakeFlow, gradientIntakeState)
        applyColdFlowState()
        applyHotFlowState()
        applyJetTailGuiState(jetTail, jetTailState)
        persistState()
        gui.controllersRecursive().forEach((controller) => controller.updateDisplay())
      },
    }

    gui.add(actions, 'reset').name('恢复默认参数')
    gui.add(actions, 'exportPreset').name('导出当前参数')

    const intakeFolder = gui.addFolder('进气流')
    bindSvgIntakeFlowGui(intakeFolder, intakeState, () => intakeFlow, persistState)
    intakeFolder.close()

    const gradientIntakeFolder = gui.addFolder('SVG 渐变进气流')
    bindSvgGradientIntakeFlowGui(
      gradientIntakeFolder,
      gradientIntakeState,
      () => gradientIntakeFlow,
      persistState
    )
    gradientIntakeFolder.close()

    bindFlowGui(gui.addFolder('冷流'), coldFlowVisualState, applyColdFlowState)
    bindFlowGui(gui.addFolder('暖流'), hotFlowVisualState, applyHotFlowState)

    const jetTailFolder = gui.addFolder('尾焰')
    bindJetTailGui(jetTailFolder, jetTailState, () => jetTail, persistState)
    jetTailFolder.close()

    gui.close()

    return () => {
      gui.destroy()
    }
  })

  const setup: BaseSceneSetup = (ctx) => {
    ctx.renderer.outputColorSpace = ctx.THREE.LinearSRGBColorSpace
    ctx.renderer.toneMapping = ctx.THREE.NoToneMapping

    svgPlane = createSvgPlane(ctx, {
      planeHeight: ENGINE_PLANE_HEIGHT,
      svgUrl: '/Engine.svg',
    })

    intakeFlow = createSvgIntakeFlow(ctx.scene, intakeState)
    gradientIntakeFlow = createSvgGradientIntakeFlow(ctx.scene, {
      ...DEFAULT_SVG_GRADIENT_INTAKE_FLOW_OPTIONS,
      ...intakePathConfig,
      worldUnitsPerViewboxX: ENGINE_WORLD_UNITS_PER_SOURCE_UNIT,
      worldUnitsPerViewboxY: ENGINE_WORLD_UNITS_PER_SOURCE_UNIT,
    })
    thermalBridge = createThermalBridge(ctx)
    exhaustBridge = createExhaustBridge(ctx)
    topColdFlow = createSvgInternalFlow(ctx.scene, {
      ...DEFAULT_SVG_INTERNAL_FLOW_OPTIONS,
      coldBottomLowerSelector: NO_SELECTOR,
      coldBottomUpperSelector: NO_SELECTOR,
      coldTopLowerSelector: NO_SELECTOR,
      coldTopUpperSelector: NO_SELECTOR,
      pathOverrides: topColdFlowPathConfig,
      warmBottomLowerSelector: NO_SELECTOR,
      warmBottomUpperSelector: NO_SELECTOR,
      warmEnabled: false,
      warmTopLowerSelector: NO_SELECTOR,
      warmTopUpperSelector: NO_SELECTOR,
      worldUnitsPerViewboxX: ENGINE_WORLD_UNITS_PER_SOURCE_UNIT,
      worldUnitsPerViewboxY: ENGINE_WORLD_UNITS_PER_SOURCE_UNIT,
      x: topColdFlowState.x,
      y: topColdFlowState.y,
      z: topColdFlowState.z,
    })
    bottomColdFlow = createSvgInternalFlow(ctx.scene, {
      ...DEFAULT_SVG_INTERNAL_FLOW_OPTIONS,
      coldBottomLowerSelector: NO_SELECTOR,
      coldBottomUpperSelector: NO_SELECTOR,
      coldTopLowerSelector: NO_SELECTOR,
      coldTopUpperSelector: NO_SELECTOR,
      pathOverrides: bottomColdFlowPathConfig,
      warmBottomLowerSelector: NO_SELECTOR,
      warmBottomUpperSelector: NO_SELECTOR,
      warmEnabled: false,
      warmTopLowerSelector: NO_SELECTOR,
      warmTopUpperSelector: NO_SELECTOR,
      worldUnitsPerViewboxX: ENGINE_WORLD_UNITS_PER_SOURCE_UNIT,
      worldUnitsPerViewboxY: ENGINE_WORLD_UNITS_PER_SOURCE_UNIT,
      x: bottomColdFlowState.x,
      y: bottomColdFlowState.y,
      z: bottomColdFlowState.z,
    })
    topHotFlow = createSvgInternalFlow(ctx.scene, {
      ...DEFAULT_SVG_INTERNAL_FLOW_OPTIONS,
      coldBottomLowerSelector: NO_SELECTOR,
      coldBottomUpperSelector: NO_SELECTOR,
      coldTopLowerSelector: NO_SELECTOR,
      coldTopUpperSelector: NO_SELECTOR,
      pathOverrides: topHotFlowPathConfig,
      warmBottomLowerSelector: NO_SELECTOR,
      warmBottomUpperSelector: NO_SELECTOR,
      warmEnabled: true,
      warmTopLowerSelector: NO_SELECTOR,
      warmTopUpperSelector: NO_SELECTOR,
      worldUnitsPerViewboxX: ENGINE_WORLD_UNITS_PER_SOURCE_UNIT,
      worldUnitsPerViewboxY: ENGINE_WORLD_UNITS_PER_SOURCE_UNIT,
      x: topHotFlowState.x,
      y: topHotFlowState.y,
      z: topHotFlowState.z,
    })
    bottomHotFlow = createSvgInternalFlow(ctx.scene, {
      ...DEFAULT_SVG_INTERNAL_FLOW_OPTIONS,
      coldBottomLowerSelector: NO_SELECTOR,
      coldBottomUpperSelector: NO_SELECTOR,
      coldTopLowerSelector: NO_SELECTOR,
      coldTopUpperSelector: NO_SELECTOR,
      pathOverrides: bottomHotFlowPathConfig,
      warmBottomLowerSelector: NO_SELECTOR,
      warmBottomUpperSelector: NO_SELECTOR,
      warmEnabled: true,
      warmTopLowerSelector: NO_SELECTOR,
      warmTopUpperSelector: NO_SELECTOR,
      worldUnitsPerViewboxX: ENGINE_WORLD_UNITS_PER_SOURCE_UNIT,
      worldUnitsPerViewboxY: ENGINE_WORLD_UNITS_PER_SOURCE_UNIT,
      x: bottomHotFlowState.x,
      y: bottomHotFlowState.y,
      z: bottomHotFlowState.z,
    })
    jetTail = createJetTail(ctx.scene, jetTailState)

    ctx.camera.position.set(0, 0, 6.5)

    applySvgIntakeFlowGuiState(intakeFlow, intakeState)
    applySvgGradientIntakeFlowGuiState(gradientIntakeFlow, gradientIntakeState)
    applyColdFlowState()
    applyHotFlowState()
    applyJetTailGuiState(jetTail, jetTailState)

    return () => {
      svgPlane?.destroy()
      intakeFlow?.destroy()
      gradientIntakeFlow?.destroy()
      bottomColdFlow?.destroy()
      topColdFlow?.destroy()
      topHotFlow?.destroy()
      bottomHotFlow?.destroy()
      thermalBridge?.destroy()
      exhaustBridge?.destroy()
      jetTail?.destroy()
      svgPlane = undefined
      bottomColdFlow = undefined
      intakeFlow = undefined
      gradientIntakeFlow = undefined
      topColdFlow = undefined
      topHotFlow = undefined
      bottomHotFlow = undefined
      thermalBridge = undefined
      exhaustBridge = undefined
      jetTail = undefined
    }
  }

  const onFrame: BaseSceneFrame = ({ elapsed }) => {
    if (!jetTail) {
      return
    }

    jetTail.update({
      glowBreath: jetTailState.glowBreath + Math.sin(elapsed * 0.8) * 0.08,
      thrust: jetTailState.thrust + Math.sin(elapsed * 2.2) * 0.12,
    })
  }
</script>

<div class="demo-shell">
  <BaseNodeScene {setup} {onFrame} cameraPosition={[0, 0, 6.5]} />
</div>

<style>
  .demo-shell {
    width: 100%;
    height: 100vh;
    overflow: hidden;
  }

  :global(.engine-feature-gui) {
    position: fixed;
    top: 12px;
    right: 12px;
    z-index: 110;
    --background-color: rgba(7, 12, 22, 0.92);
    --title-background-color: linear-gradient(90deg, rgba(22, 45, 83, 0.98), rgba(19, 81, 122, 0.98));
    --title-text-color: #dff4ff;
    --widget-color: rgba(17, 35, 63, 0.8);
    --text-color: #dbeeff;
    --number-color: #7fc8ff;
    --string-color: #9ad8ff;
    --hover-color: rgba(61, 131, 188, 0.38);
    --focus-color: rgba(77, 167, 232, 0.46);
    box-shadow: 0 14px 42px rgba(0, 0, 0, 0.35);
    border: 1px solid rgba(96, 177, 235, 0.24);
    border-radius: 12px;
    overflow: hidden;
    backdrop-filter: blur(14px);
  }

  :global(.engine-feature-gui .title) {
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }
</style>
