import * as THREE from "three";
import vertexShader from "../../shader/head/vertex.glsl?raw";
import fragmentShader from "../../shader/head/airflow.glsl?raw";

export type ExternalAirParams = {
  color: string;
  opacity: number;
  intensityGain: number;
  density: number;
  splitStart: number;
  splitHeight: number;
  height: number;
  length: number;
  intakeLength: number;
};

export class HeadAirflow {
  public mesh: THREE.Mesh;
  public material: THREE.ShaderMaterial;

  constructor(viewport: { width: number; height: number }, params: ExternalAirParams) {
    const airflowCrossSection = 28;
    const airflowPlaneLength = 46;
    const airflowLogicalLength = 32;
    const geometry = new THREE.PlaneGeometry(airflowCrossSection, airflowPlaneLength, 48, 48);
    this.material = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader,
      fragmentShader,
      uniforms: {
        iResolution: { value: new THREE.Vector3(viewport.width, viewport.height, 1.0) },
        iTime: { value: 0.0 },
        airflowColor: { value: new THREE.Color(params.color) },
        airflowOpacity: { value: params.opacity },
        airflowGain: { value: params.intensityGain },
        airflowDensity: { value: params.density },
        airflowSplitStart: { value: params.splitStart },
        airflowSplitHeight: { value: params.splitHeight },
        airflowHeight: { value: params.height },
        airflowLength: { value: params.length },
        airflowIntakeLength: { value: params.intakeLength },
        airflowActiveEnd: { value: airflowLogicalLength / airflowPlaneLength },
      },
    });

    this.mesh = new THREE.Mesh(geometry, this.material);
    this.mesh.rotation.z = -Math.PI / 2;
    this.mesh.position.x = -3;
  }

  updateResolution(width: number, height: number) {
    this.material.uniforms.iResolution.value.set(width, height, 1.0);
  }

  updateTime(time: number) {
    this.material.uniforms.iTime.value = time;
  }

  updateColor(value: string) {
    this.material.uniforms.airflowColor.value.set(value);
  }

  updateOpacity(value: number) {
    this.material.uniforms.airflowOpacity.value = value;
  }

  updateIntensityGain(value: number) {
    this.material.uniforms.airflowGain.value = value;
  }

  updateDensity(value: number) {
    this.material.uniforms.airflowDensity.value = value;
  }

  updateSplitStart(value: number) {
    this.material.uniforms.airflowSplitStart.value = value;
  }

  updateSplitHeight(value: number) {
    this.material.uniforms.airflowSplitHeight.value = value;
  }

  updateHeight(value: number) {
    this.material.uniforms.airflowHeight.value = value;
  }

  updateLength(value: number) {
    this.material.uniforms.airflowLength.value = value;
  }

  updateIntakeLength(value: number) {
    this.material.uniforms.airflowIntakeLength.value = value;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
