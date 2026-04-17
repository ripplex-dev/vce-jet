import * as THREE from "three";
import vertexShader from "../../shader/head/vertex.glsl?raw";
import fragmentShader from "../../shader/tail/airflow.glsl?raw";

export class TailAirflow {
  public mesh: THREE.Mesh;
  public material: THREE.ShaderMaterial;

  constructor(viewport: { width: number; height: number }) {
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
    this.mesh.position.set(24, 0, 1);
  }

  updateTime(time: number) {
    this.material.uniforms.iTime.value = time;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
