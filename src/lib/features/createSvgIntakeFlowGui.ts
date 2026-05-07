import type GUI from 'lil-gui'
import {
  DEFAULT_SVG_INTAKE_FLOW_OPTIONS,
  type SvgIntakeFlowHandle,
  type SvgIntakeFlowOptions,
} from './createSvgIntakeFlow'

export type SvgIntakeFlowGuiState = SvgIntakeFlowOptions & {
  renderOrder: number
  x: number
  y: number
  z: number
}

export const DEFAULT_SVG_INTAKE_FLOW_GUI_STATE: SvgIntakeFlowGuiState = {
  ...DEFAULT_SVG_INTAKE_FLOW_OPTIONS,
  renderOrder: 10,
  x: -5.15,
  y: 0.02,
  z: 0.02,
}

export function applySvgIntakeFlowGuiState(
  handle: SvgIntakeFlowHandle | undefined,
  state: SvgIntakeFlowGuiState
) {
  if (!handle) {
    return
  }

  handle.update({
    height: state.height,
    intakeBaseDensity: state.intakeBaseDensity,
    intakeCenterOffset: state.intakeCenterOffset,
    intakeColor: state.intakeColor,
    intakeCoarseDensity: state.intakeCoarseDensity,
    intakeEnd: state.intakeEnd,
    intakeEntryFadeEnd: state.intakeEntryFadeEnd,
    intakeEntryFadeStart: state.intakeEntryFadeStart,
    intakeFadeEnd: state.intakeFadeEnd,
    intakeFadeStart: state.intakeFadeStart,
    intakeGlow: state.intakeGlow,
    intakeGlowIntensity: state.intakeGlowIntensity,
    intakeHeightScale: state.intakeHeightScale,
    intakeLowerPath: state.intakeLowerPath,
    intakeFineDensity: state.intakeFineDensity,
    intakeSpeed: state.intakeSpeed,
    intakeStart: state.intakeStart,
    intakeStreakStrength: state.intakeStreakStrength,
    intakeStrength: state.intakeStrength,
    intakeUpperPath: state.intakeUpperPath,
    viewboxH: state.viewboxH,
    viewboxW: state.viewboxW,
    width: state.width,
  })

  handle.mesh.position.set(state.x, state.y, state.z)
  handle.mesh.renderOrder = state.renderOrder
}

export function bindSvgIntakeFlowGui(
  folder: GUI,
  state: SvgIntakeFlowGuiState,
  getHandle: () => SvgIntakeFlowHandle | undefined,
  onApplied?: () => void
) {
  const apply = () => {
    applySvgIntakeFlowGuiState(getHandle(), state)
    onApplied?.()
  }

  const intake = folder.addFolder('进气参数')
  intake.add(state, 'intakeStart', 0, 0.45, 0.001).name('起点 X').onChange(apply)
  intake.add(state, 'intakeEnd', 0.05, 0.65, 0.001).name('终点 X').onChange(apply)
  intake.add(state, 'intakeEntryFadeStart', 0, 1, 0.001).name('入口渐隐开始').onChange(apply)
  intake.add(state, 'intakeEntryFadeEnd', 0, 1, 0.001).name('入口渐隐结束').onChange(apply)
  intake.add(state, 'intakeHeightScale', 0.25, 2.2, 0.001).name('高度缩放').onChange(apply)
  intake.add(state, 'intakeCenterOffset', -0.3, 0.3, 0.001).name('中心偏移').onChange(apply)
  intake.add(state, 'intakeStrength', 0, 2, 0.001).name('强度').onChange(apply)
  intake.add(state, 'intakeBaseDensity', 0, 1, 0.001).name('基础密度').onChange(apply)
  intake.add(state, 'intakeCoarseDensity', 0, 1.5, 0.001).name('粗纹理密度').onChange(apply)
  intake.add(state, 'intakeFineDensity', 0, 1, 0.001).name('细纹理密度').onChange(apply)
  intake.add(state, 'intakeStreakStrength', 0, 0.2, 0.0005).name('条纹强度').onChange(apply)
  intake.add(state, 'intakeSpeed', 0, 3, 0.001).name('速度').onChange(apply)
  intake.add(state, 'intakeFadeStart', 0, 1, 0.001).name('出口渐隐开始').onChange(apply)
  intake.add(state, 'intakeFadeEnd', 0, 1, 0.001).name('出口渐隐结束').onChange(apply)
  intake.add(state, 'intakeGlowIntensity', 0, 1, 0.001).name('辉光强度').onChange(apply)
  intake.addColor(state, 'intakeColor').name('主体色').onChange(apply)
  intake.addColor(state, 'intakeGlow').name('辉光').onChange(apply)

  const transform = folder.addFolder('位置与大小')
  transform.add(state, 'x', -20, 20, 0.01).name('X').onChange(apply)
  transform.add(state, 'y', -10, 10, 0.01).name('Y').onChange(apply)
  transform.add(state, 'z', -2, 2, 0.001).name('Z').onChange(apply)
  transform.add(state, 'width', 0.1, 20, 0.01).name('宽度').onChange(apply)
  transform.add(state, 'height', 0.1, 20, 0.01).name('高度').onChange(apply)
  transform.add(state, 'renderOrder', 0, 50, 1).name('渲染顺序').onChange(apply)

  return apply
}
