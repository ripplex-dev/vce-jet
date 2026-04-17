import * as THREE from "three";
import vertexShader from "../../shader/head/vertex.glsl?raw";
import fragmentShader from "../../shader/tail/airflow.glsl?raw";

export type TailAirParams = {
  height: number;
  length: number;
};

export class TailAirflow {
  private readonly basePositionX = 24;
  private readonly halfBaseLength = 6;
  public mesh: THREE.Mesh;
  public material: THREE.ShaderMaterial;

  constructor(viewport: { width: number; height: number }, params: TailAirParams) {
    const geometry = new THREE.PlaneGeometry(5, 12, 32, 32);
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
        airflowColor: { value: new THREE.Color(0.6, 0.1, 0.0) },
        airflowOpacity: { value: 1.0 },
      },
    });

    this.mesh = new THREE.Mesh(geometry, this.material);
    this.mesh.rotation.z = -Math.PI / 2;
    this.mesh.position.set(this.basePositionX, 0, 1);
    this.updateScale(params.height, params.length);
  }

  private updateScale(height: number, length: number) {
    // Rotation swaps the plane axes in world space: local X -> world Y, local Y -> world X.
    this.mesh.scale.set(height, length, 1);
    this.mesh.position.x = this.basePositionX + this.halfBaseLength * (length - 1);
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

  dispose() {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
