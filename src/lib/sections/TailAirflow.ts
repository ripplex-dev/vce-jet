import * as THREE from "three";
import vertexShader from "../../shader/head/vertex.glsl?raw";
import fragmentShader from "../../shader/tail/airflow.glsl?raw";

export type TailAirParams = {
  height: number;
  length: number;
  forkLength: number;
};

export class TailAirflow {
  private readonly basePositionX = 25;
  private readonly geometry: THREE.PlaneGeometry;
  public mesh: THREE.Mesh;
  public material: THREE.ShaderMaterial;

  constructor(viewport: { width: number; height: number }, params: TailAirParams) {
    this.geometry = new THREE.PlaneGeometry(5, 14, 1, 1);
    this.geometry.translate(0, 7, 0);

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
        flameIntensity: { value: 1.05 },
        flameOpacity: { value: 0.95 },
        flameForkLength: { value: params.forkLength },
      },
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.rotation.z = -Math.PI / 2;
    this.mesh.position.set(this.basePositionX, 0, 1);
    this.updateScale(params.height, params.length);
  }

  private updateScale(height: number, length: number) {
    this.mesh.scale.set(height, length, 1);
  }

  updateResolution(width: number, height: number) {
    this.material.uniforms.iResolution.value.set(width, height, 1.0);
  }

  updateTime(time: number) {
    this.material.uniforms.iTime.value = time;
  }

  updateHeight(value: number) {
    this.updateScale(value, this.mesh.scale.y);
  }

  updateLength(value: number) {
    this.updateScale(this.mesh.scale.x, value);
  }

  updateForkLength(value: number) {
    this.material.uniforms.flameForkLength.value = value;
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
}
