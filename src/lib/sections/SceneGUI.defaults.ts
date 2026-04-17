import type { ExternalAirParams } from "./HeadAirflow";

export type PageBackgroundParams = {
  color: string;
};

export type SceneGuiWindLineDefault = {
  file: string;
  color: string;
  speed: number;
};

export type SceneGuiDefaults = {
  externalAir: ExternalAirParams;
  pageBackground: PageBackgroundParams;
  windLines: SceneGuiWindLineDefault[];
};

export const SCENE_GUI_DEFAULTS: SceneGuiDefaults = {
  // 头部外部空气默认参数：
  // 头部气流与尾喷流使用同一套着色逻辑，仅区分颜色与透明度。
  externalAir: {
    color: "#b1b3be",
    opacity: 0.92,
    intensityGain: 2.86,
    density: 1,
    splitStart: 0.3,
    splitHeight: 0.05,
    height: 1.33,
    length: 0.72,
    intakeLength: 0.26,
  },

  // 页面背景默认参数：
  // 控制承载 three.js 画布的页面背景色。
  pageBackground: {
    color: "#4a4a4a",
  },

  // 中部风线默认参数：
  // 每项分别描述曲线来源、风线颜色和流动速度。
  windLines: [
    { file: "01.json", color: "#334d99", speed: 0.5 },
    { file: "03.json", color: "#ff0021", speed: 0.5 },
    { file: "04.json", color: "#ff0021", speed: 0.5 },
    { file: "06.json", color: "#334d99", speed: 0.5 },
  ],
};
