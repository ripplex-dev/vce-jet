import * as THREE from "three";
import { GUI } from "lil-gui";
import type { HeadAirflow } from "./HeadAirflow";
import type { ExternalAirParams } from "./HeadAirflow";
import type { MiddleWindLines } from "./MiddleWindLines";
import { SCENE_GUI_DEFAULTS, type PageBackgroundParams, type SceneGuiDefaults } from "./SceneGUI.defaults";
import type { WindLineConfig } from "./MiddleWindLines";

export type WindLineDefaults = {
  files: string[];
  colors: THREE.Color[];
  speeds: number[];
};

export type { PageBackgroundParams } from "./SceneGUI.defaults";

export class SceneGUI {
  private gui: GUI | null = null;
  private guiActions = {
    saveDefaultsToCode: () => {
      void this.saveDefaultsToCode();
    },
  };

  static createDefaultExternalAirParams(): ExternalAirParams {
    return { ...SCENE_GUI_DEFAULTS.externalAir };
  }

  static createDefaultPageBackgroundParams(): PageBackgroundParams {
    return { ...SCENE_GUI_DEFAULTS.pageBackground };
  }

  static createDefaultWindLineDefaults(): WindLineDefaults {
    return {
      files: SCENE_GUI_DEFAULTS.windLines.map((line) => line.file),
      colors: SCENE_GUI_DEFAULTS.windLines.map((line) => new THREE.Color(line.color)),
      speeds: SCENE_GUI_DEFAULTS.windLines.map((line) => line.speed),
    };
  }

  constructor(
    private headAirflow: HeadAirflow,
    private middleWindLines: MiddleWindLines,
    private externalAirParams: ExternalAirParams,
    private pageBackgroundParams: PageBackgroundParams,
    private onPageBackgroundChange: (value: string) => void,
  ) {}

  init() {
    this.gui?.destroy();
    this.gui = new GUI({ title: "风线控制", width: 300 });

    // ── 头部气流参数 ──────────────────────────────────────
    this.gui
      .addColor(this.externalAirParams, "color")
      .name("外部空气 / 颜色")
      .onChange((v: string) => this.headAirflow.updateColor(v));

    this.gui
      .add(this.externalAirParams, "opacity", 0.1, 1.0, 0.01)
      .name("外部空气 / 透明度")
      .onChange((v: number) => this.headAirflow.updateOpacity(v));

    this.gui
      .add(this.externalAirParams, "intensityGain", 0.5, 5.0, 0.01)
      .name("外部空气 / 亮度增益")
      .onChange((v: number) => this.headAirflow.updateIntensityGain(v));

    this.gui
      .add(this.externalAirParams, "density", 0.5, 2.0, 0.01)
      .name("外部空气 / 气流密度")
      .onChange((v: number) => this.headAirflow.updateDensity(v));

    this.gui
      .add(this.externalAirParams, "splitStart", 0.0, 0.55, 0.01)
      .name("外部空气 / 分流起点")
      .onChange((v: number) => this.headAirflow.updateSplitStart(v));

    this.gui
      .add(this.externalAirParams, "splitHeight", 0.04, 0.2, 0.005)
      .name("外部空气 / 张开高度")
      .onChange((v: number) => this.headAirflow.updateSplitHeight(v));

    this.gui
      .add(this.externalAirParams, "height", 0.5, 2.0, 0.01)
      .name("外部空气 / 上下高度")
      .onChange((v: number) => this.headAirflow.updateHeight(v));

    this.gui
      .add(this.externalAirParams, "length", 0.1, 1.0, 0.01)
      .name("外部空气 / 左右长度")
      .onChange((v: number) => this.headAirflow.updateLength(v));

    this.gui
      .add(this.externalAirParams, "intakeLength", 0.05, 0.6, 0.01)
      .name("外部空气 / 左侧渐隐长度")
      .onChange((v: number) => this.headAirflow.updateIntakeLength(v));

    this.gui
      .add(this.guiActions, "saveDefaultsToCode")
      .name("同步 / 保存当前配置到代码");

    // ── 页面参数 ──────────────────────────────────────────
    this.gui
      .addColor(this.pageBackgroundParams, "color")
      .name("页面 / 背景颜色")
      .onChange((value: string) => this.onPageBackgroundChange(value));

    // ── 中间流线参数 ──────────────────────────────────────
    this.middleWindLines.lineConfigs.forEach((line, index) => {
      const folder = this.gui!.addFolder(`风线 ${line.name}`);

      folder
        .addColor(line, "color")
        .name("颜色")
        .onChange((value: string) => {
          this.middleWindLines.updateLineColor(index, new THREE.Color(value));
        });

      folder
        .add(line, "speed", 0, 2, 0.1)
        .name("流动速度")
        .onChange((value: number) => {
          this.middleWindLines.updateLineSpeed(index, value);
        });

      folder.open();
    });
  }

  private createDefaultsSnapshot(): SceneGuiDefaults {
    return {
      externalAir: {
        ...this.externalAirParams,
        color: this.normalizeColor(this.externalAirParams.color),
      },
      pageBackground: {
        color: this.normalizeColor(this.pageBackgroundParams.color),
      },
      windLines: this.middleWindLines.lineConfigs.map((line: WindLineConfig) => ({
        file: line.name,
        color: this.normalizeColor(line.color),
        speed: line.speed,
      })),
    };
  }

  private normalizeColor(value: string): string {
    return value.startsWith("#") ? value : `#${value}`;
  }

  private async saveDefaultsToCode() {
    try {
      const response = await fetch("/api/scene-gui-defaults", {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify(this.createDefaultsSnapshot()),
      });

      if (!response.ok) {
        const result = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(result?.error ?? "保存失败");
      }

      window.alert("当前 GUI 配置已写回 SceneGUI 默认配置代码。");
    } catch (error) {
      const message = error instanceof Error ? error.message : "保存失败";
      window.alert(`写回代码失败：${message}`);
    }
  }

  dispose() {
    this.gui?.destroy();
  }
}
