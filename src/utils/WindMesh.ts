import * as THREE from "three";
import fragmentWind from "../shader/wind/fragment_line_wind.glsl?raw";
import vertex from "../shader/wind/vertex_line.glsl?raw";
import type { WindAirParams } from "../lib/sections/SceneGUI.defaults";

export interface WindMeshOptions {
  radius?: number;
  radialSegments?: number;
  windAirParams: WindAirParams;
}

export default class WindMesh {
  public clock: THREE.Clock;
  public group: THREE.Group;
  public material: THREE.ShaderMaterial;
  public allLinesMesh: THREE.Mesh[] = [];
  public cb?: () => void;

  constructor(curves: THREE.CatmullRomCurve3[] = [], options: WindMeshOptions) {
    this.clock = new THREE.Clock();
    this.group = new THREE.Group();
    this.group.name = "windMeshGroup";
    this.material = this.initMaterial(options.windAirParams);
    this.group.scale.set(5, 5, 5);

    if (curves.length) {
      this.initFromCurves(curves, options);
    }
  }

  private initMaterial(params: WindAirParams): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      uniforms: {
        iTime: { value: 0 },
        airflowColor: { value: new THREE.Color(params.color) },
        airflowOpacity: { value: params.opacity },
        airflowGain: { value: params.intensityGain },
        airflowDensity: { value: params.density },
        airflowHeight: { value: params.height },
        airflowLength: { value: params.length },
        airflowIntakeLength: { value: params.intakeLength },
        airflowActiveEnd: { value: 1.0 },
      },
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: vertex,
      fragmentShader: fragmentWind,
    });
  }

  initFromCurves(curves: THREE.CatmullRomCurve3[], options: WindMeshOptions) {
    const radius = options.radius ?? 0.05;
    const radialSegments = options.radialSegments ?? 8;

    curves.forEach((curve) => {
      const geometry = new THREE.TubeGeometry(curve, 200, radius, radialSegments, false);
      const material = this.initMaterial(options.windAirParams);
      const mesh = new THREE.Mesh(geometry, material);
      this.group.add(mesh);
      this.allLinesMesh.push(mesh);
    });
  }

  private updateUniform(name: string, updater: (uniform: THREE.IUniform) => void) {
    this.allLinesMesh.forEach((mesh) => {
      const material = mesh.material as THREE.ShaderMaterial;
      const uniform = material.uniforms?.[name];
      if (uniform) updater(uniform);
    });
  }

  updateColor(value: string) {
    this.updateUniform("airflowColor", (uniform) => {
      (uniform.value as THREE.Color).set(value);
    });
  }

  updateOpacity(value: number) {
    this.updateUniform("airflowOpacity", (uniform) => {
      uniform.value = value;
    });
  }

  updateIntensityGain(value: number) {
    this.updateUniform("airflowGain", (uniform) => {
      uniform.value = value;
    });
  }

  updateDensity(value: number) {
    this.updateUniform("airflowDensity", (uniform) => {
      uniform.value = value;
    });
  }

  updateHeight(value: number) {
    this.updateUniform("airflowHeight", (uniform) => {
      uniform.value = value;
    });
  }

  updateLength(value: number) {
    this.updateUniform("airflowLength", (uniform) => {
      uniform.value = value;
    });
  }

  updateIntakeLength(value: number) {
    this.updateUniform("airflowIntakeLength", (uniform) => {
      uniform.value = value;
    });
  }

  destroy() {
    this.group.traverse((item: THREE.Object3D) => {
      const mesh = item as THREE.Mesh;
      if ((mesh as any).isMesh) {
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
      }
    });
    this.group.parent?.remove(this.group);
  }

  renderThing() {
    const time = this.clock.getElapsedTime();
    this.allLinesMesh.forEach((mesh) => {
      const material = mesh.material as THREE.ShaderMaterial;
      if (material.uniforms?.iTime) {
        material.uniforms.iTime.value = time;
      }
    });
    this.cb && this.cb();
  }
}
