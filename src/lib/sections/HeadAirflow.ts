import * as THREE from "three";
import vertexShader from "../../shader/head/vertex.glsl?raw";
import fragmentShader from "../../shader/head/fragment_blue.glsl?raw";

export type ExternalAirParams = {
  length: number;
  color: string;
  height: number;
  opacity: number;
  shaftBoundary: number;
};

export class HeadAirflow {
  public mesh: THREE.Mesh;
  public material: THREE.ShaderMaterial;

  private toExternalAirLengthUniform = (value: number) => 1.1 - value;

  constructor(viewport: { width: number; height: number }, params: ExternalAirParams) {
    const geometry = new THREE.PlaneGeometry(20, 20, 32, 32);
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
        externalAirColor: { value: new THREE.Color(params.color) },
        externalAirLength: { value: this.toExternalAirLengthUniform(params.length) },
        externalAirHeight: { value: params.height },
        externalAirOpacity: { value: params.opacity },
        shaftBoundary: { value: params.shaftBoundary },
      },
    });

    this.mesh = new THREE.Mesh(geometry, this.material);
    this.mesh.rotation.z = -Math.PI / 2;
  }

  updateResolution(width: number, height: number) {
    this.material.uniforms.iResolution.value.set(width, height, 1.0);
  }

  updateTime(time: number) {
    this.material.uniforms.iTime.value = time;
  }

  updateColor(value: string) {
    this.material.uniforms.externalAirColor.value.set(value);
  }

  updateLength(value: number) {
    this.material.uniforms.externalAirLength.value = this.toExternalAirLengthUniform(value);
  }

  updateHeight(value: number) {
    this.material.uniforms.externalAirHeight.value = value;
  }

  updateOpacity(value: number) {
    this.material.uniforms.externalAirOpacity.value = value;
  }

  updateShaftBoundary(value: number) {
    this.material.uniforms.shaftBoundary.value = value;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
