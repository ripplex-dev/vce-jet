<script lang="ts">
  import { onMount } from 'svelte'
  import GUI from 'lil-gui'
  import BaseNodeScene from '../lib/base3dscene/BaseNodeScene.svelte'
  import type { BaseSceneFrame, BaseSceneSetup } from '../lib/base3dscene/types'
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

  const STORAGE_KEY = 'gas-turbine-1-feature-controls'
  const LEGACY_STORAGE_KEY = 'gas-turbine-feature-controls'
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
    wallSlowdown: number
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

    return parseState(localStorage.getItem(STORAGE_KEY)) ?? parseState(localStorage.getItem(LEGACY_STORAGE_KEY))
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
    intakeGlowIntensity: 0.22,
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
    intakeBaseDensity: 0.34,
    intakeCenterOffset: 0,
    intakeCoarseDensity: 0.52,
    intakeEnd: 1,
    intakeEndColor: '#ff1e00',
    intakeEntryFadeEnd: 0.1,
    intakeEntryFadeStart: 0,
    intakeFadeEnd: 1,
    intakeFadeStart: 0.72,
    intakeFineDensity: 0.2,
    intakeGlow: '#ff4b35',
    intakeGlowIntensity: 0.22,
    intakeGradientBias: 1,
    intakeHeightScale: 1.26,
    intakeMidColor: '#e06052',
    intakeMidPosition: 0.56,
    intakeSpeed: 2.603,
    intakeStart: 0,
    intakeStartColor: '#63a9ff',
    intakeStreakStrength: 0.055,
    intakeStrength: 1.502,
    renderOrder: 10,
    x: 0.75,
    y: 0,
    z: 0.02,
    intakeEdgeColor: '#ff8fc5',
    intakeEdgeTintStrength: 0.42,
  }

  const baseJetTailState: JetTailGuiState = {
    ...DEFAULT_JET_TAIL_GUI_STATE,
    flowStrength: 2,
    glowBreath: 2,
    height: 13.71,
    nozzleBlendEnd: 0.226,
    nozzleBlendStart: -0.061,
    nozzleBridgeHeight: 0.083,
    nozzleBridgeStrength: 0.621,
    nozzleBridgeWidth: 0.067,
    renderOrder: 11,
    speed: 10,
    tailPointedness: 1.3,
    tailSharpness: 2.2,
    tailSoftness: 1.75,
    thrust: 0.976,
    width: 14.82,
    x: 7.35,
    y: -0.1,
    z: 0.02,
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

  const jetTailState: JetTailGuiState = {
    ...baseJetTailState,
    ...persistedState?.jetTail,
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
    axialTextureStrength: 0.5,
    baseColor: '#4f8fcd',
    brightness: 1.462,
    coreWidth: 0.672,
    flowBend: 0.1,
    flowSpeed: 4,
    glowColor: '#8fc8ff',
    glowIntensity: 0.551,
    glowWidth: 0.661,
    highlightColor: '#c7e8ff',
    layerStrength: 0.853,
    layerThickness: 0.3,
    microScaleX: 40,
    microScaleY: 12,
    microSpeed: 4,
    microTextureStrength: 0.5,
    opacity: 0.822,
    shimmer: 0.2,
    wallSlowdown: 0.24,
  }

  const baseHotFlowVisualDefaults: Partial<FlowVisualState> = {
    axialTextureFrequency: 30.21,
    axialTextureStrength: 0.5,
    baseColor: '#ff7b35',
    brightness: 1.502,
    coreWidth: 0.464,
    flowBend: 0.168,
    flowSpeed: 4,
    glowColor: '#ff4b35',
    glowIntensity: 0.26,
    glowWidth: 0.914,
    highlightColor: '#ffd29a',
    layerStrength: 0.95,
    layerThickness: 0.3,
    microScaleX: 40,
    microScaleY: 12,
    microSpeed: 1.25,
    microTextureStrength: 0.265,
    opacity: 0.986,
    shimmer: 0.2,
    wallSlowdown: 1,
  }

  const coldFlowVisualState: FlowVisualState = {
    ...createBaseFlowVisualState(coldFlowState, 'cold'),
    ...baseColdFlowVisualDefaults,
    ...persistedState?.coldFlow,
  }

  const hotFlowVisualState: FlowVisualState = {
    ...createBaseFlowVisualState(hotFlowState, 'warm'),
    ...baseHotFlowVisualDefaults,
    ...persistedState?.hotFlow,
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
      flowBend: coldFlowVisualState.flowBend,
      flowSpeed: coldFlowVisualState.flowSpeed,
      layerStrength: coldFlowVisualState.layerStrength,
      layerThickness: coldFlowVisualState.layerThickness,
      microScaleX: coldFlowVisualState.microScaleX,
      microScaleY: coldFlowVisualState.microScaleY,
      microSpeed: coldFlowVisualState.microSpeed,
      microTextureStrength: coldFlowVisualState.microTextureStrength,
      shimmer: coldFlowVisualState.shimmer,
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
      flowBend: coldFlowVisualState.flowBend,
      flowSpeed: coldFlowVisualState.flowSpeed,
      layerStrength: coldFlowVisualState.layerStrength,
      layerThickness: coldFlowVisualState.layerThickness,
      microScaleX: coldFlowVisualState.microScaleX,
      microScaleY: coldFlowVisualState.microScaleY,
      microSpeed: coldFlowVisualState.microSpeed,
      microTextureStrength: coldFlowVisualState.microTextureStrength,
      shimmer: coldFlowVisualState.shimmer,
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
      microScaleX: hotFlowVisualState.microScaleX,
      microScaleY: hotFlowVisualState.microScaleY,
      microSpeed: hotFlowVisualState.microSpeed,
      microTextureStrength: hotFlowVisualState.microTextureStrength,
      shimmer: hotFlowVisualState.shimmer,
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
      microScaleX: hotFlowVisualState.microScaleX,
      microScaleY: hotFlowVisualState.microScaleY,
      microSpeed: hotFlowVisualState.microSpeed,
      microTextureStrength: hotFlowVisualState.microTextureStrength,
      shimmer: hotFlowVisualState.shimmer,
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

    ctx.camera.position.set(0, 0, 10)
    ctx.controls?.target.set(0, 0, 0)
    ctx.controls?.update()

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
      jetTail?.destroy()
      svgPlane = undefined
      bottomColdFlow = undefined
      intakeFlow = undefined
      gradientIntakeFlow = undefined
      topColdFlow = undefined
      topHotFlow = undefined
      bottomHotFlow = undefined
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
  <BaseNodeScene {setup} {onFrame} enableOrbitControls />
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
