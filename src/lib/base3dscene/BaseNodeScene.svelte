<script lang="ts">
  import { onMount } from 'svelte'
  import * as THREE from 'three'
  import { WebGLNodesHandler } from 'three/addons/tsl/WebGLNodesHandler.js'
  import type { ColorRepresentation } from 'three'
  import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
  import type { BaseSceneContext, BaseSceneFrame, BaseSceneSetup } from './types'

  const DEFAULT_WIDTH = 800
  const DEFAULT_HEIGHT = 600

  export let width: number | null = null
  export let height: number | null = null
  export let antialias = true
  export let alpha = false
  export let clearColor: ColorRepresentation | null = 0x0b1020
  export let pixelRatioCap = 2
  export let cameraFov = 75
  export let cameraNear = 0.1
  export let cameraFar = 1000
  export let cameraPosition: [number, number, number] = [0, 0, 5]
  export let enableOrbitControls = false
  export let controlsEnableDamping = true
  export let controlsDampingFactor = 0.08
  export let controlsTarget: [number, number, number] = [0, 0, 0]
  export let setup: BaseSceneSetup | undefined = undefined
  export let onFrame: BaseSceneFrame | undefined = undefined

  let container: HTMLDivElement | undefined
  let scene: THREE.Scene | undefined
  let camera: THREE.PerspectiveCamera | undefined
  let renderer: THREE.WebGLRenderer | undefined
  let clock: THREE.Clock | undefined
  let controls: OrbitControls | undefined
  let parentResizeObserver: ResizeObserver | undefined
  let frameId = 0
  let context: BaseSceneContext | undefined
  let setupCleanup: (() => void) | void

  const resolveDimension = (
    explicitValue: number | null,
    parentValue: number | undefined,
    viewportValue: number,
    fallbackValue: number
  ) => {
    if (typeof explicitValue === 'number' && explicitValue > 0) {
      return explicitValue
    }

    if (typeof parentValue === 'number' && parentValue > 0) {
      return parentValue
    }

    return viewportValue > 0 ? viewportValue : fallbackValue
  }

  const syncBackground = () => {
    if (!scene || !renderer) {
      return
    }

    if (clearColor === null) {
      scene.background = null
      renderer.setClearColor(0x000000, alpha ? 0 : 1)
      return
    }

    scene.background = new THREE.Color(clearColor)
  }

  const syncCamera = () => {
    if (!camera) {
      return
    }

    camera.fov = cameraFov
    camera.near = cameraNear
    camera.far = cameraFar
    camera.position.set(cameraPosition[0], cameraPosition[1], cameraPosition[2])
    camera.updateProjectionMatrix()
  }

  const syncControls = () => {
    if (!camera || !renderer) {
      return
    }

    if (!enableOrbitControls) {
      controls?.dispose()
      controls = undefined

      if (context) {
        context.controls = undefined
      }
      return
    }

    if (!controls) {
      controls = new OrbitControls(camera, renderer.domElement)

      if (context) {
        context.controls = controls
      }
    }

    controls.enableDamping = controlsEnableDamping
    controls.dampingFactor = controlsDampingFactor
    controls.target.set(controlsTarget[0], controlsTarget[1], controlsTarget[2])
    controls.update()
  }

  const syncSize = () => {
    if (!container || !camera || !renderer) {
      return
    }

    const parentEl = container.parentElement
    const nextWidth = resolveDimension(width, parentEl?.clientWidth, window.innerWidth, DEFAULT_WIDTH)
    const nextHeight = resolveDimension(
      height,
      parentEl?.clientHeight,
      window.innerHeight,
      DEFAULT_HEIGHT
    )

    camera.aspect = nextWidth / nextHeight
    camera.updateProjectionMatrix()
    renderer.setSize(nextWidth, nextHeight)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, pixelRatioCap))
  }

  $: {
    clearColor
    alpha
    syncBackground()
  }

  $: {
    cameraFov
    cameraNear
    cameraFar
    cameraPosition
    syncCamera()
  }

  $: {
    enableOrbitControls
    controlsEnableDamping
    controlsDampingFactor
    controlsTarget
    syncControls()
  }

  $: {
    width
    height
    pixelRatioCap
    syncSize()
  }

  onMount(() => {
    if (!container) {
      return
    }

    const containerEl = container

    scene = new THREE.Scene()
    camera = new THREE.PerspectiveCamera(cameraFov, 1, cameraNear, cameraFar)
    renderer = new THREE.WebGLRenderer({ antialias, alpha })
    clock = new THREE.Clock()

    renderer.setNodesHandler(new WebGLNodesHandler())
    renderer.domElement.style.display = 'block'
    containerEl.appendChild(renderer.domElement)

    syncBackground()
    syncCamera()
    syncSize()

    context = {
      THREE,
      camera,
      clock,
      container: containerEl,
      controls,
      renderer,
      resize: syncSize,
      scene,
    }

    syncControls()
    setupCleanup = setup?.(context)

    const parentEl = containerEl.parentElement
    if (parentEl) {
      parentResizeObserver = new ResizeObserver(syncSize)
      parentResizeObserver.observe(parentEl)
    }

    window.addEventListener('resize', syncSize)

    const animate = () => {
      if (!context || !clock || !scene || !camera || !renderer) {
        return
      }

      const delta = clock.getDelta()
      const elapsed = clock.getElapsedTime()

      onFrame?.({
        ...context,
        delta,
        elapsed,
      })

      controls?.update()
      renderer.render(scene, camera)
      frameId = requestAnimationFrame(animate)
    }

    animate()

    return () => {
      cancelAnimationFrame(frameId)
      parentResizeObserver?.disconnect()
      window.removeEventListener('resize', syncSize)
      setupCleanup?.()
      controls?.dispose()
      renderer?.dispose()

      if (renderer && containerEl.contains(renderer.domElement)) {
        containerEl.removeChild(renderer.domElement)
      }
    }
  })
</script>

<div bind:this={container} class="scene-root"></div>

<style>
  .scene-root {
    overflow: hidden;
  }
</style>
