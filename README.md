# vce-jet

基于 SvelteKit + Three.js 的喷气发动机气流可视化项目。

## 技术栈

- [SvelteKit](https://kit.svelte.dev/) — 全栈框架
- [Three.js](https://threejs.org/) r184 — 3D 渲染
- [TSL](https://github.com/mrdoob/three.js/wiki/Three.js-Shading-Language)（Three Shading Language）— Three.js 内置的节点式着色器系统，替代原始 GLSL
- [lil-gui](https://lil-gui.georgealways.com/) — 参数调试面板
- TypeScript + Vite

## 开发

```bash
npm install
npm run dev
```

访问 [http://localhost:5173/gasturbine](http://localhost:5173/gasturbine)

## 页面路由

| 路径          | 说明                                                   |
| ------------- | ------------------------------------------------------ |
| `/`           | 喷气发动机外部气流场景                                 |
| `/gasturbine` | 燃气涡轮内部气流可视化（Three.js + TSL，SVG 路径驱动） |

## GasTurbine 页面（`/gasturbine`）

主要开发页面，渲染燃气涡轮发动机的多层气流效果，包含：

- **进气流**（`svgIntakeFlow`）：基于 SVG 路径的粒子进气流，可配置上下边界路径、密度、颜色、速度等
- **渐变进气流**（`gradientSvgIntakeFlow`）：带多段颜色渐变的进气流，支持边缘着色和辉光效果
- **冷气流**（`coldFlow`）：涵道冷气道上下对称流场，蓝色系
- **热气流**（`hotFlow`）：核心燃烧热气道上下对称流场，橙红色系
- **喷尾**（`jetTail`）：发动机尾喷管火焰效果

### 参数调试

页面内置 **lil-gui** 调试面板（右上角），可实时调整所有视觉参数。

- 点击「导出当前参数」可在控制台打印完整 JSON preset
- 点击「恢复默认参数」可重置为代码中的 base 默认值

### 依赖的静态资源

以下 SVG 文件需放在 `static/` 根目录：

| 文件                  | 用途                                            |
| --------------------- | ----------------------------------------------- |
| `Engine.svg`          | 发动机底图（SVG 平面贴图）⚠️ 未提交，见下方说明 |
| `intake_insider.svg`  | 进气流路径                                      |
| `cold_upper_path.svg` | 冷气道上路径                                    |
| `cold_lower_path.svg` | 冷气道下路径                                    |
| `hot_upper_path.svg`  | 热气道上路径                                    |
| `hot_lower_path.svg`  | 热气道下路径                                    |

> ⚠️ **`Engine.svg` 未包含在仓库中**：该文件包含版权敏感的发动机图纸，由于本仓库为 public，已将其从 git 追踪中移除。请自行获取该文件并放置于 `static/Engine.svg`。

### 修改默认参数

默认参数定义在 `src/pages/GasTurbine.svelte` 中的各 `base*State` 常量：

```ts
const baseIntakeState; // 进气流默认值
const baseGradientIntakeState; // 渐变进气流默认值
const baseJetTailState; // 喷尾默认值
const baseTopColdFlowState; // 冷气流位置
const baseHotFlowVisualDefaults; // 热气流视觉默认值
// ...
```

## 项目结构

```
src/
├── routes/          # SvelteKit 路由（文件即路由）
│   ├── +page.svelte          # 根路径页面
│   ├── gasturbine/           # /gasturbine 路由
│   └── api/                  # API 端点
├── pages/           # 页面组件
├── lib/             # 核心库
│   ├── base3dscene/ # Three.js 场景基类
│   ├── features/    # 各气流特效模块
│   └── sections/    # jet-scene 子系统
├── shader/          # TSL 着色器节点（Three Shading Language）
├── curves/          # 气流曲线数据（JSON）
static/
└── textures/        # 静态纹理资源
```

## 静态资源

SVG 流场文件放置于 `static/` 根目录，通过绝对路径 `/xxx.svg` 访问。

## API

`POST /api/scene-gui-defaults` — 保存场景 GUI 默认参数到本地文件（仅 dev 模式）
