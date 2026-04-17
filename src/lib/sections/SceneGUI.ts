import { GUI } from "lil-gui";
import type { HeadAirflow } from "./HeadAirflow";
import type { ExternalAirParams } from "./HeadAirflow";
import type { MiddleWindLines } from "./MiddleWindLines";
import type { TailAirflow, TailAirParams } from "./TailAirflow";
import { SCENE_GUI_DEFAULTS, type PageBackgroundParams, type SceneGuiDefaults, type WindAirParams } from "./SceneGUI.defaults";

export type WindLineDefaults = {
  files: string[];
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

  static createDefaultWindAirParams(): WindAirParams {
    return { ...SCENE_GUI_DEFAULTS.windAir };
  }

  static createDefaultTailAirParams(): TailAirParams {
    return { ...SCENE_GUI_DEFAULTS.tailAir };
  }

  static createDefaultWindLineDefaults(): WindLineDefaults {
    return {
      files: SCENE_GUI_DEFAULTS.windLines.map((line) => line.file),
    };
  }

  constructor(
    private headAirflow: HeadAirflow,
    private middleWindLines: MiddleWindLines,
    private tailAirflow: TailAirflow,
    private externalAirParams: ExternalAirParams,
    private windAirParams: WindAirParams,
    private tailAirParams: TailAirParams,
    private pageBackgroundParams: PageBackgroundParams,
    private onPageBackgroundChange: (value: string) => void,
  ) {}

  init() {
    this.gui?.destroy();
    this.gui = new GUI({ title: "风线控制", width: 300 });

    // ── 头部气流参数 ──────────────────────────────────────
    const headFolder = this.gui.addFolder("头部气流");

    headFolder
      .addColor(this.externalAirParams, "color")
      .name("颜色")
      .onChange((v: string) => this.headAirflow.updateColor(v));

    headFolder
      .add(this.externalAirParams, "opacity", 0.1, 1.0, 0.01)
      .name("透明度")
      .onChange((v: number) => this.headAirflow.updateOpacity(v));

    headFolder
      .add(this.externalAirParams, "intensityGain", 0.5, 5.0, 0.01)
      .name("亮度增益")
      .onChange((v: number) => this.headAirflow.updateIntensityGain(v));

    headFolder
      .add(this.externalAirParams, "density", 0.5, 2.0, 0.01)
      .name("气流密度")
      .onChange((v: number) => this.headAirflow.updateDensity(v));

    headFolder
      .add(this.externalAirParams, "splitStart", 0.0, 0.55, 0.01)
      .name("分流起点")
      .onChange((v: number) => this.headAirflow.updateSplitStart(v));

    headFolder
      .add(this.externalAirParams, "splitHeight", 0.04, 0.2, 0.005)
      .name("张开高度")
      .onChange((v: number) => this.headAirflow.updateSplitHeight(v));

    headFolder
      .add(this.externalAirParams, "height", 0.5, 2.0, 0.01)
      .name("上下高度")
      .onChange((v: number) => this.headAirflow.updateHeight(v));

    headFolder
      .add(this.externalAirParams, "length", 0.1, 1.0, 0.01)
      .name("左右长度")
      .onChange((v: number) => this.headAirflow.updateLength(v));

    headFolder
      .add(this.externalAirParams, "intakeLength", 0.05, 0.6, 0.01)
      .name("左侧渐隐长度")
      .onChange((v: number) => this.headAirflow.updateIntakeLength(v));

    headFolder.open();

    const windFolder = this.gui.addFolder("中部风线");

    windFolder
      .addColor(this.windAirParams, "color")
      .name("颜色")
      .onChange((v: string) => this.middleWindLines.updateColor(v));

    windFolder
      .add(this.windAirParams, "opacity", 0.1, 1.0, 0.01)
      .name("透明度")
      .onChange((v: number) => this.middleWindLines.updateOpacity(v));

    windFolder
      .add(this.windAirParams, "intensityGain", 0.5, 5.0, 0.01)
      .name("亮度增益")
      .onChange((v: number) => this.middleWindLines.updateIntensityGain(v));

    windFolder
      .add(this.windAirParams, "density", 0.5, 2.0, 0.01)
      .name("气流密度")
      .onChange((v: number) => this.middleWindLines.updateDensity(v));

    windFolder
      .add(this.windAirParams, "height", 0.5, 2.0, 0.01)
      .name("上下高度")
      .onChange((v: number) => this.middleWindLines.updateHeight(v));

    windFolder
      .add(this.windAirParams, "length", 0.1, 1.0, 0.01)
      .name("左右长度")
      .onChange((v: number) => this.middleWindLines.updateLength(v));

    windFolder
      .add(this.windAirParams, "intakeLength", 0.05, 0.6, 0.01)
      .name("左侧渐隐长度")
      .onChange((v: number) => this.middleWindLines.updateIntakeLength(v));

    windFolder.open();

    const tailFolder = this.gui.addFolder("尾焰");

    tailFolder
      .add(this.tailAirParams, "height", 0.8, 8, 0.01)
      .name("喷口高度 / 直径")
      .onChange((v: number) => this.tailAirflow.updateHeight(v));

    tailFolder
      .add(this.tailAirParams, "length", 0.6, 3.2, 0.01)
      .name("尾焰长度")
      .onChange((v: number) => this.tailAirflow.updateLength(v));

    tailFolder
      .add(this.tailAirParams, "forkLength", 0.18, 0.8, 0.01)
      .name("前锥长度")
      .onChange((v: number) => this.tailAirflow.updateForkLength(v));

    tailFolder.open();

    this.gui
      .add(this.guiActions, "saveDefaultsToCode")
      .name("同步 / 保存当前配置到代码");

    // ── 页面参数 ──────────────────────────────────────────
    this.gui
      .addColor(this.pageBackgroundParams, "color")
      .name("页面 / 背景颜色")
      .onChange((value: string) => this.onPageBackgroundChange(value));

  }

  private createDefaultsSnapshot(): SceneGuiDefaults {
    return {
      externalAir: {
        ...this.externalAirParams,
        color: this.normalizeColor(this.externalAirParams.color),
      },
      windAir: {
        ...this.windAirParams,
        color: this.normalizeColor(this.windAirParams.color),
      },
      tailAir: {
        ...this.tailAirParams,
      },
      pageBackground: {
        color: this.normalizeColor(this.pageBackgroundParams.color),
      },
      windLines: this.middleWindLines.files.map((file: string) => ({
        file,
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
