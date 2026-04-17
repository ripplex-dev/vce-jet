import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { HeadAirflow, type ExternalAirParams } from "./sections/HeadAirflow";
import { MiddleWindLines } from "./sections/MiddleWindLines";
import { TailAirflow, type TailAirParams } from "./sections/TailAirflow";
import type { WindAirParams } from "./sections/SceneGUI.defaults";
import { SceneGUI, type PageBackgroundParams } from "./sections/SceneGUI";

export async function mountJetScene(container: HTMLElement): Promise<() => void> {
  // ── 场景基础设施 ──────────────────────────────────────
  const scene = new THREE.Scene();
  const originCameraPos = { x: 11.622624235764015, y: -1.3526329929552927, z: 30 };
  const originControlsTarget = {
    x: 11.622624235764015,
    y: -1.3526329929552945,
    z: 8.346082239228905e-17,
  };
  const initialFrustumHeight =
    2 *
    Math.abs(originCameraPos.z - originControlsTarget.z) *
    Math.tan(THREE.MathUtils.degToRad(75 / 2));

  const camera = new THREE.OrthographicCamera(0, 0, 0, 0, 0.1, 1000);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  const controls = new OrbitControls(camera, renderer.domElement);
  const clock = new THREE.Clock();
  let animationFrame = 0;
  const pageBackgroundParams: PageBackgroundParams = SceneGUI.createDefaultPageBackgroundParams();
  const previousBackgroundColors = {
    html: document.documentElement.style.backgroundColor,
    body: document.body.style.backgroundColor,
    container: container.style.backgroundColor,
    parent: container.parentElement?.style.backgroundColor ?? "",
  };

  const getViewport = () => ({
    width: container.clientWidth || window.innerWidth,
    height: container.clientHeight || window.innerHeight,
  });

  const applyPageBackgroundColor = (value: string) => {
    document.documentElement.style.backgroundColor = value;
    document.body.style.backgroundColor = value;
    container.style.backgroundColor = value;
    container.parentElement?.style.setProperty("background-color", value);
  };

  const updateCameraProjection = () => {
    const { width, height } = getViewport();
    const aspect = width / height;
    const halfH = initialFrustumHeight / 2;
    const halfW = halfH * aspect;
    camera.left = -halfW;
    camera.right = halfW;
    camera.top = halfH;
    camera.bottom = -halfH;
    camera.updateProjectionMatrix();
  };

  updateCameraProjection();
  camera.position.set(originCameraPos.x, originCameraPos.y, originCameraPos.z);
  camera.lookAt(originControlsTarget.x, originControlsTarget.y, originControlsTarget.z);

  const { width, height } = getViewport();
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  applyPageBackgroundColor(pageBackgroundParams.color);
  container.appendChild(renderer.domElement);

  controls.target.set(originControlsTarget.x, originControlsTarget.y, originControlsTarget.z);
  controls.enableRotate = false;
  controls.screenSpacePanning = true;
  controls.mouseButtons.LEFT = THREE.MOUSE.PAN;
  controls.mouseButtons.RIGHT = THREE.MOUSE.PAN;
  controls.touches.ONE = THREE.TOUCH.PAN;
  controls.touches.TWO = THREE.TOUCH.DOLLY_PAN;
  controls.update();

  const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
  const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
  directionalLight.position.set(10, 20, 10);
  scene.add(camera, ambientLight, directionalLight);

  // ── GUI 参数 ──────────────────────────────────────────
  const externalAirParams: ExternalAirParams = SceneGUI.createDefaultExternalAirParams();
  const windAirParams: WindAirParams = SceneGUI.createDefaultWindAirParams();
  const tailAirParams: TailAirParams = SceneGUI.createDefaultTailAirParams();

  // ── 第一部分：头部气流 (进气口蓝色气流) ──────────────────
  const viewport = getViewport();
  const headAirflow = new HeadAirflow(viewport, externalAirParams);
  scene.add(headAirflow.mesh);

  // ── 第二部分：中间流线 (沿曲线的管道风线) ────────────────
  const middleWindLines = new MiddleWindLines(
    SceneGUI.createDefaultWindLineDefaults(),
    windAirParams,
  );

  // ── 第三部分：尾部气流 (尾喷口火焰) ─────────────────────
  const tailAirflow = new TailAirflow(viewport, tailAirParams);
  scene.add(tailAirflow.mesh);

  // ── GUI 控制面板 ──────────────────────────────────────
  const sceneGUI = new SceneGUI(
    headAirflow,
    middleWindLines,
    tailAirflow,
    externalAirParams,
    windAirParams,
    tailAirParams,
    pageBackgroundParams,
    applyPageBackgroundColor,
  );

  // ── 事件与动画循环 ────────────────────────────────────
  const handleResize = () => {
    const v = getViewport();
    updateCameraProjection();
    renderer.setSize(v.width, v.height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    headAirflow.updateResolution(v.width, v.height);
    tailAirflow.updateResolution(v.width, v.height);
  };

  const animate = () => {
    animationFrame = window.requestAnimationFrame(animate);
    const time = clock.getElapsedTime();

    headAirflow.updateTime(time);
    tailAirflow.updateTime(time);
    middleWindLines.update();

    controls.update();
    renderer.render(scene, camera);
  };

  window.addEventListener("resize", handleResize);
  void middleWindLines.init(scene).then(() => sceneGUI.init());
  animate();

  // ── 清理 ──────────────────────────────────────────────
  return () => {
    window.cancelAnimationFrame(animationFrame);
    window.removeEventListener("resize", handleResize);
    sceneGUI.dispose();
    headAirflow.dispose();
    middleWindLines.dispose();
    tailAirflow.dispose();
    controls.dispose();
    renderer.dispose();
    renderer.domElement.remove();
    document.documentElement.style.backgroundColor = previousBackgroundColors.html;
    document.body.style.backgroundColor = previousBackgroundColors.body;
    container.style.backgroundColor = previousBackgroundColors.container;
    if (container.parentElement) {
      container.parentElement.style.backgroundColor = previousBackgroundColors.parent;
    }
  };
}
