import * as THREE from "three";
import Tools from "../../tools/tool";
import WindMesh from "../../utils/WindMesh";
import type { WindLineDefaults } from "./SceneGUI";

type CurvePoint = { x: number; y: number; z: number };
type CurveFile = { points: CurvePoint[] };

export type WindLineConfig = {
  name: string;
  color: string;
  speed: number;
};

export class MiddleWindLines {
  public windMesh: WindMesh | null = null;
  public lineConfigs: WindLineConfig[] = [];

  constructor(private defaults: WindLineDefaults) {
    this.lineConfigs = defaults.files.map((file, index) => ({
      name: file,
      color: `#${defaults.colors[index].getHexString()}`,
      speed: defaults.speeds[index],
    }));
  }

  private async loadCurveFromJson(fileName: string): Promise<THREE.CatmullRomCurve3 | null> {
    const url = new URL(`../../curves/${fileName}`, import.meta.url);
    const fileContent = await Tools.loadFileTemplate(url);
    const data = JSON.parse(fileContent) as CurveFile;

    const points = (data.points || []).map(
      (point) => new THREE.Vector3(point.x, point.y, point.z)
    );

    if (!points.length) return null;
    return new THREE.CatmullRomCurve3(points);
  }

  async init(scene: THREE.Scene) {
    const curveResults = await Promise.all(
      this.defaults.files.map((file) => this.loadCurveFromJson(file))
    );
    const curves = curveResults.filter(
      (curve): curve is THREE.CatmullRomCurve3 => curve !== null
    );

    if (!curves.length) return;

    this.windMesh?.destroy();
    this.windMesh = new WindMesh(curves, {
      radius: 0.18,
      radialSegments: 16,
      colors: this.defaults.colors,
      speeds: this.defaults.speeds,
    });
    this.windMesh.group.position.z += 2;
    scene.add(this.windMesh.group);
  }

  updateLineColor(index: number, color: THREE.Color) {
    this.windMesh?.updateLineColor(index, color);
  }

  updateLineSpeed(index: number, speed: number) {
    this.windMesh?.updateLineSpeed(index, speed);
  }

  update() {
    this.windMesh?.renderThing();
  }

  dispose() {
    this.windMesh?.destroy();
  }
}
