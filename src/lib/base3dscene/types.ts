import type * as THREE from 'three'
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'

export type BaseSceneContext = {
  THREE: typeof import('three')
  camera: THREE.PerspectiveCamera
  clock: THREE.Clock
  container: HTMLDivElement
  controls?: OrbitControls
  renderer: THREE.WebGLRenderer
  resize: () => void
  scene: THREE.Scene
}

export type BaseSceneSetup = (context: BaseSceneContext) => void | (() => void)

export type BaseSceneFrame = (
  context: BaseSceneContext & {
    delta: number
    elapsed: number
  }
) => void
