import { dev } from "$app/environment";
import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import type { SceneGuiDefaults } from "$lib/sections/SceneGUI.defaults";

const DEFAULTS_FILE_PATH = path.resolve("src/lib/sections/SceneGUI.defaults.ts");

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

const isColorString = (value: unknown): value is string =>
  typeof value === "string" && /^#?[0-9a-fA-F]{6}$/.test(value);

const normalizeColor = (value: string): string =>
  value.startsWith("#") ? value.toLowerCase() : `#${value.toLowerCase()}`;

const isSceneGuiDefaults = (value: unknown): value is SceneGuiDefaults => {
  if (!value || typeof value !== "object") return false;

  const defaults = value as Record<string, unknown>;
  const externalAir = defaults.externalAir as Record<string, unknown> | undefined;
  const pageBackground = defaults.pageBackground as Record<string, unknown> | undefined;
  const windLines = defaults.windLines;

  if (!externalAir || !pageBackground || !Array.isArray(windLines)) return false;

  return (
    isColorString(externalAir.color) &&
    isFiniteNumber(externalAir.opacity) &&
    isFiniteNumber(externalAir.intensityGain) &&
    isFiniteNumber(externalAir.density) &&
    isFiniteNumber(externalAir.splitStart) &&
    isFiniteNumber(externalAir.splitHeight) &&
    isFiniteNumber(externalAir.height) &&
    isFiniteNumber(externalAir.length) &&
    isFiniteNumber(externalAir.intakeLength) &&
    isColorString(pageBackground.color) &&
    windLines.every((line) => {
      if (!line || typeof line !== "object") return false;
      const item = line as Record<string, unknown>;
      return (
        typeof item.file === "string" &&
        isColorString(item.color) &&
        isFiniteNumber(item.speed)
      );
    })
  );
};

const formatDefaultsModule = (defaults: SceneGuiDefaults): string => {
  const externalAir = defaults.externalAir;
  const pageBackground = defaults.pageBackground;
  const windLines = defaults.windLines
    .map(
      (line) =>
        `    { file: ${JSON.stringify(line.file)}, color: ${JSON.stringify(
          normalizeColor(line.color)
        )}, speed: ${line.speed} },`
    )
    .join("\n");

  return `import type { ExternalAirParams } from "./HeadAirflow";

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
    color: ${JSON.stringify(normalizeColor(externalAir.color))},
    opacity: ${externalAir.opacity},
    intensityGain: ${externalAir.intensityGain},
    density: ${externalAir.density},
    splitStart: ${externalAir.splitStart},
    splitHeight: ${externalAir.splitHeight},
    height: ${externalAir.height},
    length: ${externalAir.length},
    intakeLength: ${externalAir.intakeLength},
  },

  // 页面背景默认参数：
  // 控制承载 three.js 画布的页面背景色。
  pageBackground: {
    color: ${JSON.stringify(normalizeColor(pageBackground.color))},
  },

  // 中部风线默认参数：
  // 每项分别描述曲线来源、风线颜色和流动速度。
  windLines: [
${windLines}
  ],
};
`;
};

export const POST: RequestHandler = async ({ request }) => {
  if (!dev) {
    return json({ error: "仅开发环境允许将 GUI 配置写回源码。" }, { status: 403 });
  }

  const payload = (await request.json().catch(() => null)) as unknown;
  if (!isSceneGuiDefaults(payload)) {
    return json({ error: "GUI 配置格式不合法。" }, { status: 400 });
  }

  await writeFile(DEFAULTS_FILE_PATH, formatDefaultsModule(payload), "utf8");
  return json({ ok: true });
};
