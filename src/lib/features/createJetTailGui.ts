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
    flowStrength: state.flowStrength,
    glowBreath: state.glowBreath,
    height: state.height,
    speed: state.speed,
    tailSoftness: state.tailSoftness,
    thrust: state.thrust,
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

  const transform = folder.addFolder('位置与大小')
  transform.add(state, 'x', -20, 20, 0.01).name('X').onChange(apply)
  transform.add(state, 'y', -10, 10, 0.01).name('Y').onChange(apply)
  transform.add(state, 'z', -2, 2, 0.001).name('Z').onChange(apply)
  transform.add(state, 'width', 0.1, 40, 0.01).name('宽度').onChange(apply)
  transform.add(state, 'height', 0.1, 20, 0.01).name('高度').onChange(apply)
  transform.add(state, 'renderOrder', 0, 50, 1).name('渲染顺序').onChange(apply)

  return apply
}
