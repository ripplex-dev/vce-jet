import * as THREE from "three";
import fragmentWind from "../shader/wind/fragment_line_wind.glsl?raw";
import vertex from "../shader/wind/vertex_line.glsl?raw";

export interface WindMeshOptions {
  radius?: number;
  radialSegments?: number;
  colors?: THREE.Color[];
  speeds?: number[];
}

export default class WindMesh {
  public clock: THREE.Clock;
  public group: THREE.Group;
  public material: THREE.ShaderMaterial;
  public allLinesMesh: THREE.Mesh[] = [];
  public cb?: () => void;

  constructor(curves: THREE.CatmullRomCurve3[] = [], options: WindMeshOptions = {}) {
    this.clock = new THREE.Clock();
    this.group = new THREE.Group();
    this.group.name = "windMeshGroup";
    // 默认材质（用于兼容，实际每条曲线会使用自己的材质）
    this.material = this.initMaterial();
    // 整个风线组整体放大 5 倍
    this.group.scale.set(5, 5, 5);

    if (curves.length) {
      this.initFromCurves(curves, options);
    }
  }

  private initMaterial(
    color: THREE.Color = new THREE.Color(0.2, 0.3, 0.6),
    speed: number = 0.5
  ): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      uniforms: {
        vTime: { value: 0 },
        color: { value: color },
        vProgress: { value: 0.8 },
        opacity: { value: 1.0 },
        random: { value: Math.random() },
        speed: { value: speed },
        noiseScale: { value: 1.0 },
        detailScale: { value: 1.0 },
        noiseStrength: { value: 1.0 },
        flowJitter: { value: 1.0 },
      },
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: vertex,
      fragmentShader: fragmentWind,
    });
  }

  // 根据曲线生成管道几何体
  initFromCurves(curves: THREE.CatmullRomCurve3[], options: WindMeshOptions = {}) {
    const radius = options.radius ?? 0.05;
    const radialSegments = options.radialSegments ?? 8;
    const colors = options.colors || [];
    const speeds = options.speeds || [];
    // 默认蓝色
    const defaultColor = new THREE.Color(0.2, 0.3, 0.6);
    const defaultSpeed = 0.5;

    curves.forEach((curve, index) => {
      const tubularSegments = 200;
      const geometry = new THREE.TubeGeometry(
        curve,
        tubularSegments,
        radius,
        radialSegments,
        false
      );

      // 为每条曲线使用对应的颜色和速度，如果没有提供则使用默认值
      const curveColor = colors[index] || defaultColor;
      const curveSpeed = speeds[index] !== undefined ? speeds[index] : defaultSpeed;
      const material = this.initMaterial(curveColor, curveSpeed);
      
      const mesh = new THREE.Mesh(geometry, material);
      mesh.material.uniforms.random.value = Math.random();
      mesh.material.uniforms.noiseScale.value = THREE.MathUtils.randFloat(0.85, 1.25);
      mesh.material.uniforms.detailScale.value = THREE.MathUtils.randFloat(0.8, 1.35);
      mesh.material.uniforms.noiseStrength.value = THREE.MathUtils.randFloat(0.8, 1.2);
      mesh.material.uniforms.flowJitter.value = THREE.MathUtils.randFloat(0.85, 1.15);
      this.group.add(mesh);
      this.allLinesMesh.push(mesh);
    });
  }

  // 更新指定索引的风线颜色
  updateLineColor(index: number, color: THREE.Color) {
    if (index >= 0 && index < this.allLinesMesh.length) {
      const material = this.allLinesMesh[index].material as THREE.ShaderMaterial;
      if (material.uniforms && material.uniforms.color) {
        material.uniforms.color.value = color;
      }
    }
  }

  // 更新指定索引的风线速度
  updateLineSpeed(index: number, speed: number) {
    if (index >= 0 && index < this.allLinesMesh.length) {
      const material = this.allLinesMesh[index].material as THREE.ShaderMaterial;
      if (material.uniforms && material.uniforms.speed) {
        material.uniforms.speed.value = speed;
      }
    }
  }

  // 释放资源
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

  // 渲染更新
  renderThing() {
    const time = -this.clock.getElapsedTime();
    // 更新所有材质的时间
    this.allLinesMesh.forEach((mesh) => {
      const material = mesh.material as THREE.ShaderMaterial;
      if (material.uniforms && material.uniforms.vTime) {
        material.uniforms.vTime.value = time;
      }
    });
    this.cb && this.cb();
  }
}
