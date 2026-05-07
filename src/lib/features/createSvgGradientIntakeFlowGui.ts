import type GUI from 'lil-gui'
import {
  DEFAULT_SVG_GRADIENT_INTAKE_FLOW_OPTIONS,
  type SvgGradientIntakeFlowHandle,
  type SvgGradientIntakeFlowOptions,
} from './createSvgGradientIntakeFlow'

export type SvgGradientIntakeFlowGuiState = Omit<
  SvgGradientIntakeFlowOptions,
  'height' | 'lowerSelector' | 'svgEl' | 'svgUrl' | 'upperSelector' | 'viewboxH' | 'viewboxW' | 'width' | 'worldUnitsPerViewboxX' | 'worldUnitsPerViewboxY'
> & {
  renderOrder: number
  x: number
  y: number
  z: number
}

export const DEFAULT_SVG_GRADIENT_INTAKE_FLOW_GUI_STATE: SvgGradientIntakeFlowGuiState = {
  intakeBaseDensity: DEFAULT_SVG_GRADIENT_INTAKE_FLOW_OPTIONS.intakeBaseDensity,
  intakeCenterOffset: DEFAULT_SVG_GRADIENT_INTAKE_FLOW_OPTIONS.intakeCenterOffset,
  intakeCoarseDensity: DEFAULT_SVG_GRADIENT_INTAKE_FLOW_OPTIONS.intakeCoarseDensity,
  intakeEnd: DEFAULT_SVG_GRADIENT_INTAKE_FLOW_OPTIONS.intakeEnd,
  intakeEndColor: DEFAULT_SVG_GRADIENT_INTAKE_FLOW_OPTIONS.intakeEndColor,
  intakeEntryFadeEnd: DEFAULT_SVG_GRADIENT_INTAKE_FLOW_OPTIONS.intakeEntryFadeEnd,
  intakeEntryFadeStart: DEFAULT_SVG_GRADIENT_INTAKE_FLOW_OPTIONS.intakeEntryFadeStart,
  intakeFadeEnd: DEFAULT_SVG_GRADIENT_INTAKE_FLOW_OPTIONS.intakeFadeEnd,
  intakeFadeStart: DEFAULT_SVG_GRADIENT_INTAKE_FLOW_OPTIONS.intakeFadeStart,
  intakeFineDensity: DEFAULT_SVG_GRADIENT_INTAKE_FLOW_OPTIONS.intakeFineDensity,
  intakeGlow: DEFAULT_SVG_GRADIENT_INTAKE_FLOW_OPTIONS.intakeGlow,
  intakeGlowIntensity: DEFAULT_SVG_GRADIENT_INTAKE_FLOW_OPTIONS.intakeGlowIntensity,
  intakeGradientBias: DEFAULT_SVG_GRADIENT_INTAKE_FLOW_OPTIONS.intakeGradientBias,
  intakeHeightScale: DEFAULT_SVG_GRADIENT_INTAKE_FLOW_OPTIONS.intakeHeightScale,
  intakeMidColor: DEFAULT_SVG_GRADIENT_INTAKE_FLOW_OPTIONS.intakeMidColor,
  intakeMidPosition: DEFAULT_SVG_GRADIENT_INTAKE_FLOW_OPTIONS.intakeMidPosition,
  intakeSpeed: DEFAULT_SVG_GRADIENT_INTAKE_FLOW_OPTIONS.intakeSpeed,
  intakeStart: DEFAULT_SVG_GRADIENT_INTAKE_FLOW_OPTIONS.intakeStart,
  intakeStartColor: DEFAULT_SVG_GRADIENT_INTAKE_FLOW_OPTIONS.intakeStartColor,
  intakeStreakStrength: DEFAULT_SVG_GRADIENT_INTAKE_FLOW_OPTIONS.intakeStreakStrength,
  intakeStrength: DEFAULT_SVG_GRADIENT_INTAKE_FLOW_OPTIONS.intakeStrength,
  renderOrder: 10,
  x: -4.5,
  y: 0.0,
  z: 0.02,
}

export function applySvgGradientIntakeFlowGuiState(
  handle: SvgGradientIntakeFlowHandle | undefined,
  state: SvgGradientIntakeFlowGuiState
) {
  if (!handle) {
    return
  }

  handle.update({
    intakeBaseDensity: state.intakeBaseDensity,
    intakeCenterOffset: state.intakeCenterOffset,
    intakeCoarseDensity: state.intakeCoarseDensity,
    intakeEnd: state.intakeEnd,
    intakeEndColor: state.intakeEndColor,
    intakeEntryFadeEnd: state.intakeEntryFadeEnd,
    intakeEntryFadeStart: state.intakeEntryFadeStart,
    intakeFadeEnd: state.intakeFadeEnd,
    intakeFadeStart: state.intakeFadeStart,
    intakeFineDensity: state.intakeFineDensity,
    intakeGlow: state.intakeGlow,
    intakeGlowIntensity: state.intakeGlowIntensity,
    intakeGradientBias: state.intakeGradientBias,
    intakeHeightScale: state.intakeHeightScale,
    intakeMidColor: state.intakeMidColor,
    intakeMidPosition: state.intakeMidPosition,
    intakeSpeed: state.intakeSpeed,
    intakeStart: state.intakeStart,
    intakeStartColor: state.intakeStartColor,
    intakeStreakStrength: state.intakeStreakStrength,
    intakeStrength: state.intakeStrength,
  })

  handle.mesh.position.set(state.x, state.y, state.z)
  handle.mesh.renderOrder = state.renderOrder
}

export function bindSvgGradientIntakeFlowGui(
  folder: GUI,
  state: SvgGradientIntakeFlowGuiState,
  getHandle: () => SvgGradientIntakeFlowHandle | undefined,
  onApplied?: () => void
) {
  const apply = () => {
    applySvgGradientIntakeFlowGuiState(getHandle(), state)
    onApplied?.()
  }

  const intake = folder.addFolder('进气参数')
  intake.add(state, 'intakeStart', 0, 1, 0.001).name('起点 X').onChange(apply)
  intake.add(state, 'intakeEnd', 0, 1, 0.001).name('终点 X').onChange(apply)
  intake.add(state, 'intakeEntryFadeStart', 0, 1, 0.001).name('入口渐隐开始').onChange(apply)
  intake.add(state, 'intakeEntryFadeEnd', 0, 1, 0.001).name('入口渐隐结束').onChange(apply)
  intake.add(state, 'intakeHeightScale', 0.25, 2.2, 0.001).name('高度缩放').onChange(apply)
  intake.add(state, 'intakeCenterOffset', -0.5, 0.5, 0.001).name('中心偏移').onChange(apply)
  intake.add(state, 'intakeStrength', 0, 2, 0.001).name('强度').onChange(apply)
  intake.add(state, 'intakeBaseDensity', 0, 1, 0.001).name('基础密度').onChange(apply)
  intake.add(state, 'intakeCoarseDensity', 0, 1.5, 0.001).name('粗纹理密度').onChange(apply)
  intake.add(state, 'intakeFineDensity', 0, 1, 0.001).name('细纹理密度').onChange(apply)
  intake.add(state, 'intakeStreakStrength', 0, 0.2, 0.0005).name('条纹强度').onChange(apply)
  intake.add(state, 'intakeSpeed', 0, 3, 0.001).name('速度').onChange(apply)
  intake.add(state, 'intakeFadeStart', 0, 1, 0.001).name('出口渐隐开始').onChange(apply)
  intake.add(state, 'intakeFadeEnd', 0, 1, 0.001).name('出口渐隐结束').onChange(apply)
  intake.add(state, 'intakeGlowIntensity', 0, 1, 0.001).name('辉光强度').onChange(apply)
  intake.add(state, 'intakeGradientBias', 0.2, 3, 0.001).name('渐变曲线').onChange(apply)
  intake.add(state, 'intakeMidPosition', 0.05, 0.95, 0.001).name('过渡位置').onChange(apply)
  intake.addColor(state, 'intakeStartColor').name('冷端色').onChange(apply)
  intake.addColor(state, 'intakeMidColor').name('过渡色').onChange(apply)
  intake.addColor(state, 'intakeEndColor').name('热端色').onChange(apply)
  intake.addColor(state, 'intakeGlow').name('辉光').onChange(apply)

  const transform = folder.addFolder('位置')
  transform.add(state, 'x', -20, 20, 0.01).name('X').onChange(apply)
  transform.add(state, 'y', -10, 10, 0.01).name('Y').onChange(apply)
  transform.add(state, 'z', -2, 2, 0.001).name('Z').onChange(apply)
  transform.add(state, 'renderOrder', 0, 50, 1).name('渲染顺序').onChange(apply)

  return apply
}
