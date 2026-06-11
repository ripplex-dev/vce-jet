import type GUI from 'lil-gui'
import {
  DEFAULT_JET_TAIL_OPTIONS,
  type JetTailHandle,
  type JetTailOptions,
} from './createJetTail'

export type JetTailGuiState = JetTailOptions & {
  renderOrder: number
  x: number
  y: number
  z: number
}

export const DEFAULT_JET_TAIL_GUI_STATE: JetTailGuiState = {
  ...DEFAULT_JET_TAIL_OPTIONS,
  renderOrder: 11,
  x: 9,
  y: -0.1,
  z: 0.02,
}

export function applyJetTailGuiState(
  handle: JetTailHandle | undefined,
  state: JetTailGuiState
) {
  if (!handle) {
    return
  }

  handle.update({
    coolingStrength: state.coolingStrength,
    coreBlendEnd: state.coreBlendEnd,
    coreBlendStart: state.coreBlendStart,
    coreCoolColor: state.coreCoolColor,
    coreHotColor: state.coreHotColor,
    coreIntensity: state.coreIntensity,
    coreWidth: state.coreWidth,
    distortionStrength: state.distortionStrength,
    flowStrength: state.flowStrength,
    glowBreath: state.glowBreath,
    handoffEnd: state.handoffEnd,
    handoffStart: state.handoffStart,
    height: state.height,
    inletEnergy: state.inletEnergy,
    outerBlendEnd: state.outerBlendEnd,
    outerBlendStart: state.outerBlendStart,
    outerCoolColor: state.outerCoolColor,
    outerHotColor: state.outerHotColor,
    outerIntensity: state.outerIntensity,
    outerWidth: state.outerWidth,
    outletFadeStart: state.outletFadeStart,
    plumeLength: state.plumeLength,
    sourcePosition: state.sourcePosition,
    speed: state.speed,
    taperEnd: state.taperEnd,
    taperStart: state.taperStart,
    tailSoftness: state.tailSoftness,
    temperatureFadeEnd: state.temperatureFadeEnd,
    temperatureFadeStart: state.temperatureFadeStart,
    thrust: state.thrust,
    turbulence: state.turbulence,
    width: state.width,
  })

  handle.mesh.position.set(state.x, state.y, state.z)
  handle.mesh.renderOrder = state.renderOrder
}

export function bindJetTailGui(
  folder: GUI,
  state: JetTailGuiState,
  getHandle: () => JetTailHandle | undefined,
  onApplied?: () => void
) {
  const apply = () => {
    applyJetTailGuiState(getHandle(), state)
    onApplied?.()
  }

  folder.add(state, 'speed', 0, 20, 0.01).name('速度').onChange(apply)
  folder.add(state, 'thrust', 0, 2, 0.001).name('推力').onChange(apply)
  folder.add(state, 'flowStrength', 0, 2, 0.001).name('流动强度').onChange(apply)
  folder.add(state, 'glowBreath', 0, 2, 0.001).name('呼吸感').onChange(apply)
  folder.add(state, 'tailSoftness', 0.55, 1.75, 0.001).name('边缘柔和度').onChange(apply)

  const blend = folder.addFolder('形状与衔接')
  blend.add(state, 'sourcePosition', -2.5, -0.5, 0.001).name('喷口起点').onChange(apply)
  blend.add(state, 'plumeLength', 0.25, 5, 0.001).name('尾流长度').onChange(apply)
  blend.add(state, 'outerWidth', 0.005, 0.5, 0.001).name('外层宽度').onChange(apply)
  blend.add(state, 'coreWidth', 0.005, 0.3, 0.001).name('亮芯宽度').onChange(apply)
  blend.add(state, 'taperStart', 0, 1, 0.001).name('收拢起点').onChange(apply)
  blend.add(state, 'taperEnd', 0, 1, 0.001).name('收拢终点').onChange(apply)
  blend.add(state, 'outerBlendStart', -1, 1, 0.001).name('外层衔接起点').onChange(apply)
  blend.add(state, 'outerBlendEnd', -1, 1, 0.001).name('外层衔接终点').onChange(apply)
  blend.add(state, 'coreBlendStart', -1, 1, 0.001).name('亮芯衔接起点').onChange(apply)
  blend.add(state, 'coreBlendEnd', -1, 1, 0.001).name('亮芯衔接终点').onChange(apply)
  blend.add(state, 'inletEnergy', 0, 1, 0.001).name('入口亮度').onChange(apply)
  blend.add(state, 'handoffStart', -1, 1, 0.001).name('亮度过渡起点').onChange(apply)
  blend.add(state, 'handoffEnd', -1, 1, 0.001).name('亮度过渡终点').onChange(apply)
  blend.add(state, 'outletFadeStart', 0, 1, 0.001).name('末端渐隐起点').onChange(apply)
  blend.close()

  const appearance = folder.addFolder('颜色与冷却')
  appearance.addColor(state, 'outerHotColor').name('外层高温色').onChange(apply)
  appearance.addColor(state, 'outerCoolColor').name('外层冷却色').onChange(apply)
  appearance.add(state, 'outerIntensity', 0, 3, 0.001).name('外层亮度').onChange(apply)
  appearance.addColor(state, 'coreHotColor').name('亮芯高温色').onChange(apply)
  appearance.addColor(state, 'coreCoolColor').name('亮芯冷却色').onChange(apply)
  appearance.add(state, 'coreIntensity', 0, 3, 0.001).name('亮芯亮度').onChange(apply)
  appearance.add(state, 'temperatureFadeStart', 0, 1, 0.001).name('降温起点').onChange(apply)
  appearance.add(state, 'temperatureFadeEnd', 0, 1, 0.001).name('降温终点').onChange(apply)
  appearance.add(state, 'coolingStrength', 0, 1, 0.001).name('冷却衰减').onChange(apply)
  appearance.close()

  const motion = folder.addFolder('运动细节')
  motion.add(state, 'distortionStrength', 0, 0.2, 0.001).name('气流偏移').onChange(apply)
  motion.add(state, 'turbulence', 0, 2, 0.001).name('边缘扰动').onChange(apply)
  motion.close()

  const transform = folder.addFolder('位置与大小')
  transform.add(state, 'x', -20, 20, 0.01).name('X').onChange(apply)
  transform.add(state, 'y', -10, 10, 0.01).name('Y').onChange(apply)
  transform.add(state, 'z', -2, 2, 0.001).name('Z').onChange(apply)
  transform.add(state, 'width', 0.1, 40, 0.01).name('宽度').onChange(apply)
  transform.add(state, 'height', 0.1, 20, 0.01).name('高度').onChange(apply)
  transform.add(state, 'renderOrder', 0, 50, 1).name('渲染顺序').onChange(apply)

  return apply
}
