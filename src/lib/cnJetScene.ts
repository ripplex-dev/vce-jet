import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GUI } from "lil-gui";
import vertexShader from "../shader/head/vertex.glsl?raw";
import fragmentShader from "../shader/head/fragment_blue.glsl?raw";
import fragmentShader2 from "../shader/head/fragment.glsl?raw";
import Tools from "../tools/tool";
import WindMesh from "../utils/WindMesh";

type CurvePoint = { x: number; y: number; z: number };
type CurveFile = { points: CurvePoint[] };
type ExternalAirParams = {
  length: number;
  color: string;
  height: number;
  opacity: number;
  shaftBoundary: number;
};

export async function mountCnJetScene(container: HTMLElement): Promise<() => void> {
  const scene = new THREE.Scene();
  const originCameraPos = {
    x: 11.622624235764015,
    y: -1.3526329929552927,
    z: 30,
  };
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
  const guiParams = {
    externalAir: {
      length: 0.58,
      color: "#001a99",
      height: 1.0,
      opacity: 0.92,
      shaftBoundary: 0.18,
    } satisfies ExternalAirParams,
    lines: [] as Array<{
      name: string;
      color: string;
      speed: number;
    }>,
  };
  let gui: GUI | null = null;
  let windMesh: WindMesh | null = null;
  let animationFrame = 0;
  const toExternalAirLengthUniform = (value: number) => 1.1 - value;

  const getViewport = () => ({
    width: container.clientWidth || window.innerWidth,
    height: container.clientHeight || window.innerHeight,
  });

  const updateCameraProjection = () => {
    const { width, height } = getViewport();
    const aspect = width / height;
    const halfFrustumHeight = initialFrustumHeight / 2;
    const halfFrustumWidth = halfFrustumHeight * aspect;

    camera.left = -halfFrustumWidth;
    camera.right = halfFrustumWidth;
    camera.top = halfFrustumHeight;
    camera.bottom = -halfFrustumHeight;
    camera.updateProjectionMatrix();
  };

  updateCameraProjection();
  camera.position.set(originCameraPos.x, originCameraPos.y, originCameraPos.z);
  camera.lookAt(
    originControlsTarget.x,
    originControlsTarget.y,
    originControlsTarget.z
  );

  const { width, height } = getViewport();
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  container.appendChild(renderer.domElement);

  controls.target.set(
    originControlsTarget.x,
    originControlsTarget.y,
    originControlsTarget.z
  );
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

  const geometry = new THREE.PlaneGeometry(20, 20, 32, 32);
  const geometry2 = new THREE.PlaneGeometry(5, 12, 32, 32);
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader,
    fragmentShader,
    uniforms: {
      iResolution: {
        value: new THREE.Vector3(width, height, 1.0),
      },
      iTime: {
        value: 0.0,
      },
      externalAirColor: {
        value: new THREE.Color(guiParams.externalAir.color),
      },
      externalAirLength: {
        value: toExternalAirLengthUniform(guiParams.externalAir.length),
      },
      externalAirHeight: {
        value: guiParams.externalAir.height,
      },
      externalAirOpacity: {
        value: guiParams.externalAir.opacity,
      },
      shaftBoundary: {
        value: guiParams.externalAir.shaftBoundary,
      },
    },
  });
  const material2 = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader,
    fragmentShader: fragmentShader2,
    uniforms: {
      iResolution: {
        value: new THREE.Vector3(width, height, 1.0),
      },
      iTime: {
        value: 0.0,
      },
    },
  });
  const plane = new THREE.Mesh(geometry, material);
  plane.rotation.z = -Math.PI / 2;
  scene.add(plane);

  const plane2 = new THREE.Mesh(geometry2, material2);
  plane2.rotation.z = -Math.PI / 2;
  plane2.position.set(24, 0, 1);
  scene.add(plane2);

  async function loadCurveFromJson(
    fileName: string
  ): Promise<THREE.CatmullRomCurve3 | null> {
    const url = new URL(`../curves/${fileName}`, import.meta.url);
    const fileContent = await Tools.loadFileTemplate(url);
    const data = JSON.parse(fileContent) as CurveFile;

    const points = (data.points || []).map(
      (point) => new THREE.Vector3(point.x, point.y, point.z)
    );

    if (!points.length) return null;

    return new THREE.CatmullRomCurve3(points);
  }

  const initGUI = () => {
    gui?.destroy();
    gui = new GUI({ title: "风线控制", width: 300 });

    const updateExternalAirColor = (value: string) => {
      material.uniforms.externalAirColor.value.set(value);
    };
    const updateExternalAirLength = (value: number) => {
      material.uniforms.externalAirLength.value = toExternalAirLengthUniform(value);
    };
    const updateExternalAirHeight = (value: number) => {
      material.uniforms.externalAirHeight.value = value;
    };
    const updateExternalAirOpacity = (value: number) => {
      material.uniforms.externalAirOpacity.value = value;
    };
    const updateShaftBoundary = (value: number) => {
      material.uniforms.shaftBoundary.value = value;
    };

    gui
      .add(guiParams.externalAir, "length", 0.2, 0.9, 0.01)
      .name("外部空气 / 左右长度")
      .onChange(updateExternalAirLength);

    gui
      .addColor(guiParams.externalAir, "color")
      .name("外部空气 / 颜色")
      .onChange(updateExternalAirColor);

    gui
      .add(guiParams.externalAir, "height", 0.5, 2.0, 0.01)
      .name("外部空气 / 上下高度")
      .onChange(updateExternalAirHeight);

    gui
      .add(guiParams.externalAir, "opacity", 0.2, 1.5, 0.01)
      .name("外部空气 / 透明度")
      .onChange(updateExternalAirOpacity);

    gui
      .add(guiParams.externalAir, "shaftBoundary", 0.05, 0.5, 0.01)
      .name("外部空气 / 轴分界点")
      .onChange(updateShaftBoundary);

    guiParams.lines.forEach((line, index) => {
      const folder = gui!.addFolder(`风线 ${line.name}`);

      folder
        .addColor(line, "color")
        .name("颜色")
        .onChange((value: string) => {
          if (!windMesh) return;
          windMesh.updateLineColor(index, new THREE.Color(value));
        });

      folder
        .add(line, "speed", 0, 2, 0.1)
        .name("流动速度")
        .onChange((value: number) => {
          windMesh?.updateLineSpeed(index, value);
        });

      folder.open();
    });
  };

  const initCurvesFromFolder = async () => {
    const files = ["01.json", "03.json", "04.json", "06.json"];
    const curveResults = await Promise.all(files.map((file) => loadCurveFromJson(file)));
    const curves = curveResults.filter(
      (curve): curve is THREE.CatmullRomCurve3 => curve !== null
    );

    if (!curves.length) return;

    const colors = [
      new THREE.Color(0.2, 0.3, 0.6),
      new THREE.Color(1.0, 0.0, 0.13),
      new THREE.Color(1.0, 0.0, 0.13),
      new THREE.Color(0.2, 0.3, 0.6),
    ];
    const speeds = [0.5, 0.5, 0.5, 0.5];

    windMesh?.destroy();
    windMesh = new WindMesh(curves, {
      radius: 0.18,
      radialSegments: 16,
      colors,
      speeds,
    });
    windMesh.group.position.z += 2;
    scene.add(windMesh.group);

    guiParams.lines = files.map((file, index) => ({
      name: file,
      color: `#${colors[index].getHexString()}`,
      speed: speeds[index],
    }));

    initGUI();
  };

  const handleResize = () => {
    const nextViewport = getViewport();
    updateCameraProjection();
    renderer.setSize(nextViewport.width, nextViewport.height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    material.uniforms.iResolution.value.set(
      nextViewport.width,
      nextViewport.height,
      1.0
    );
  };

  const animate = () => {
    animationFrame = window.requestAnimationFrame(animate);
    const time = clock.getElapsedTime();

    material.uniforms.iTime.value = time;
    material2.uniforms.iTime.value = time;
    windMesh?.renderThing();
    controls.update();
    renderer.render(scene, camera);
  };

  window.addEventListener("resize", handleResize);
  void initCurvesFromFolder();
  animate();

  return () => {
    window.cancelAnimationFrame(animationFrame);
    window.removeEventListener("resize", handleResize);
    gui?.destroy();
    windMesh?.destroy();
    controls.dispose();
    material.dispose();
    material2.dispose();
    geometry.dispose();
    geometry2.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  };
}
