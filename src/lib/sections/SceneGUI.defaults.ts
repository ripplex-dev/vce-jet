import type { ExternalAirParams } from "./HeadAirflow";
import type { TailAirParams } from "./TailAirflow";

export type PageBackgroundParams = {
  color: string;
};

export type WindAirParams = {
  color: string;
  opacity: number;
  intensityGain: number;
  density: number;
  height: number;
  length: number;
  intakeLength: number;
};

export type SceneGuiWindLineDefault = {
  file: string;
};

export type SceneGuiDefaults = {
  externalAir: ExternalAirParams;
  windAir: WindAirParams;
  tailAir: TailAirParams;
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

  // 中部风线参数：
  // 与头部气流分开控制，不包含分流配置。
  windAir: {
    color: "#b1b3be",
    opacity: 0.92,
    intensityGain: 2.86,
    density: 1,
    height: 1.33,
    length: 0.72,
    intakeLength: 0.26,
  },

  // 尾部气流参数：
  // 控制尾喷流上下截面与左右长度比例。
  tailAir: {
    height: 3.42,
    length: 2.5,
  },

  // 页面背景默认参数：
  // 控制承载 three.js 画布的页面背景色。
  pageBackground: {
    color: "#4a4a4a",
  },

  // 中部风线默认参数：
  // 每项分别描述曲线来源。
  windLines: [
    { file: "01.json" },
    { file: "03.json" },
    { file: "04.json" },
    { file: "06.json" },
  ],
};
