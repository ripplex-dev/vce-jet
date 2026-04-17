import * as THREE from "three";
import Tools from "../../tools/tool";
import WindMesh from "../../utils/WindMesh";
import type { WindLineDefaults } from "./SceneGUI";
import type { WindAirParams } from "./SceneGUI.defaults";

type CurvePoint = { x: number; y: number; z: number };
type CurveFile = { points: CurvePoint[] };

export class MiddleWindLines {
  public windMesh: WindMesh | null = null;
  public files: string[];

  constructor(
    private defaults: WindLineDefaults,
    private windAirParams: WindAirParams,
  ) {
    this.files = [...defaults.files];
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
      windAirParams: this.windAirParams,
    });
    this.windMesh.group.position.z += 2;
    scene.add(this.windMesh.group);
  }

  updateColor(value: string) {
    this.windMesh?.updateColor(value);
  }

  updateOpacity(value: number) {
    this.windMesh?.updateOpacity(value);
  }

  updateIntensityGain(value: number) {
    this.windMesh?.updateIntensityGain(value);
  }

  updateDensity(value: number) {
    this.windMesh?.updateDensity(value);
  }

  updateHeight(value: number) {
    this.windMesh?.updateHeight(value);
  }

  updateLength(value: number) {
    this.windMesh?.updateLength(value);
  }

  updateIntakeLength(value: number) {
    this.windMesh?.updateIntakeLength(value);
  }

  update() {
    this.windMesh?.renderThing();
  }

  dispose() {
    this.windMesh?.destroy();
  }
}
