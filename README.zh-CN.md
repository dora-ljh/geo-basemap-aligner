# geo-basemap-aligner

[English](./README.md) | **简体中文**

一个浏览器里用的小工具，用来把 **[ECharts](https://echarts.apache.org/) 渲染的 geo 地图对齐到一张底图**。
底图打底，上面叠一层半透明的 ECharts `geo`（投影由 [d3-geo](https://github.com/d3/d3-geo) 提供），
然后拖拽 / 调 `投影 · center · zoom · rotate · stretchX · stretchY`，让渲染的地图严丝合缝贴住底图，最后把这套
参数复制到你的生产配置里。

🔗 在线工具：<https://tools.lijihui.top/tool/geo-basemap-aligner>

> 典型场景：你有一张 ECharts 世界/中国地图，要把它精确叠在一张卫星影像（如 NASA Blue Marble）
> 或一张手绘/透视变形的艺术底图上。手动试投影参数很痛苦，这个工具几下拖拽就能对齐。

---

## 功能

- **无投影 + 14 种 d3-geo 投影** —— 使用 ECharts 默认经纬度映射，或选择墨卡托、等距圆柱、横轴墨卡托、等积/等角/等距圆锥、Albers、Natural Earth、
  Equal Earth、等积/等距方位、球极平面、球心、正射。实时切换，哪种最贴底图用哪种。
- **底图加载** —— 内置默认底图（Blue Marble），也可运行时用 **文件选择 / 拖拽 / URL** 换成自己的。
- **GeoJSON 加载** —— 运行时用 文件 / URL 换叠加要素；加载后视图自动居中到新数据，立刻可见。
- **精细调参** —— 每个参数都有 滑块 + 数字框 + `−`/`＋` 步进按钮；地图上可鼠标拖拽平移、滚轮缩放；
  拖动后数值自动回填到输入框。
- **填充透明度（Fill α）** —— 调叠加层区域填充的透明度，对齐时能透过叠加层看清底图。
- **底图尺寸与适配** —— 可设底图框宽/高（只填一边，另一边按图片宽高比自适应）；可选 `object-fit`
  （`fill` / `contain` / `cover` …）。尺寸留空 = 图片原始像素尺寸。
- **全局自适应** —— 无论底图设多大，都把整个舞台缩放进可视区完整显示，**且调试面板不参与缩放**
  （始终清晰）。关闭时舞台保持原始大小，超出可视区时**出滚动条**可滚。
- **面板可拖拽** —— 拖标题栏移动面板，避免挡住要对齐的区域。
- **中英双语** —— 默认中文 / 英文，面板内一键切换，或用 `lang` 参数指定。
- **复制参数** —— 一键把 `{ projection, center, zoom, rotate, stretchX, stretchY }` 复制到剪贴板。
- **重置配置** —— 恢复初始对齐参数和填充透明度，不替换已加载的底图或 GeoJSON；新加载数据的自动居中视图会作为重置基准。
- **两种接入方式** —— React 组件 **和** 框架无关的 `new` 实例（见 *嵌入到你的项目*）。

---

## 快速开始

```bash
git clone https://github.com/dora-ljh/geo-basemap-aligner.git
cd geo-basemap-aligner
npm install
npm run dev        # 本地开发服务器（默认 Blue Marble 底图）
npm run build      # 打包静态站到 dist/
npm run preview    # 预览生产构建
```

它是个 Vite 应用，`npm run build` 产出 `dist/` 里一个自包含的静态站（`base: './'`，部署到任意路径
都能正常加载，包括 `/tool/geo-basemap-aligner/` 这种子路径）。本仓库**不发布到 npm**，是个自己跑/
自己部署的开源工具。

---

## 工具用法

打开页面，面板停靠在右上角（拖标题栏可移动）。

| 控件 | 作用 |
| --- | --- |
| **底图 → 文件 / URL** | 加载底图图片（也可直接把图片拖到页面上） |
| **尺寸（W / H）** | 底图框像素尺寸；只填一边，另一边按图片比例自适应；留空 = 图片原始尺寸 |
| **适配（Fit）** | 底图的 `object-fit`（`fill` 时叠加层与底图完全同框；`contain`/`cover` 保持图片比例） |
| **全局自适应** | 把整个舞台缩放进屏幕（面板不缩放）；关闭 + 尺寸超大 ⇒ 出滚动条 |
| **GeoJSON → 文件 / URL** | 换叠加要素；加载后视图自动居中到新数据 |
| **投影** | 不使用自定义投影，或从 14 种 d3-geo 投影中选择 |
| **经度 / 纬度** | 地图中心经纬度 |
| **缩放** | ECharts geo 缩放级别 |
| **旋转（rotate）** | 中央经线（0 = 标准；世界图太平洋居中 ≈ 150） |
| **左右/上下拉伸** | 投影完成后分别横向或纵向拉伸叠加层；无投影时也可使用 |
| **Fill α** | 叠加层区域填充透明度 |
| **复制参数** | 把当前对齐参数复制到剪贴板 |
| **重置配置** | 恢复初始对齐参数和填充透明度；新加载 GeoJSON 时保留其自动居中的视图 |
| **中 / EN** | 切换面板语言 |

流程：加载底图 → 选最贴的投影 → 拖拽/滚轮粗对 → 用滑块和步进微调 `center / zoom / rotate /
stretchX / stretchY` → **复制参数** → 粘到你的生产配置。

---

## 嵌入到你的项目

对齐引擎可复用。框架无关的类 `GeoBasemapAligner`（纯 DOM + ECharts，**不依赖 React**）是核心；
React 组件 `<GeoAligner>` 只是它的薄封装。从 `src/` 引入即可（本仓库是工具仓库、非 npm 包——
复制 `src/` 文件或用路径/子模块引用）。

**React**

```tsx
import { GeoAligner } from './geo-basemap-aligner/src';

<div style={{ width: '100vw', height: '100vh' }}>
  <GeoAligner
    baseImage="/world.jpg"
    geojson={worldGeoJson}
    globalFit
    lang="zh"
    onChange={(p) => console.log(p)}
  />
</div>
```

**命令式（`new` 实例）**

```ts
import { GeoBasemapAligner } from './geo-basemap-aligner/src';

const aligner = new GeoBasemapAligner('#app', {
  baseImage: '/world.jpg',
  geojson: worldGeoJson,
  onChange: (p) => console.log(p),
});
aligner.update({ overlayColor: '#39f' }); // 换底图 / geojson / 语言 / 颜色 / globalFit …
aligner.getParams();                       // 取最近一次对齐参数
aligner.destroy();
```

### Props / 选项

| 名称 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| `geojson` | `GeoJSON` | — | 叠加的地图要素（FeatureCollection） |
| `baseImage?` | `string` | — | 底图 URL/dataURL（也可运行时加载） |
| `baseImageFit?` | `'fill' \| 'contain' \| 'cover' \| 'none' \| 'scale-down'` | `'fill'` | 底图 `object-fit` |
| `baseImageStyle?` | `CSSProperties` | — | 合并到底图 `<img>` 的额外样式 |
| `width?` / `height?` | `number` | 铺满父容器 | viewport 像素尺寸 |
| `initial?` | `Partial<AlignParams>` | 见下 | 初始对齐参数 |
| `overlayOpacity?` | `number` | `0.3` | 叠加层区域填充透明度 |
| `overlayColor?` | `string` | `'#ff2d55'` | 叠加层边界 + 填充颜色 |
| `globalFit?` | `boolean` | `false` | 把舞台缩放进 viewport |
| `lang?` | `'zh' \| 'en'` | `'zh'` | 面板语言（面板内可切） |
| `mapName?` | `string` | `'aligner-map'` | ECharts `registerMap` 名（多实例需唯一） |
| `onChange?` | `(p: AlignParams) => void` | — | 拖拽 / 输入 / 切投影时触发 |

`AlignParams = { projection, center: [lon, lat], zoom, rotate, stretchX, stretchY }`，
默认 `{ projection: 'equirectangular', center: [-0.5, -0.34], zoom: 1.24, rotate: 0, stretchX: 1, stretchY: 1 }`。

> 嵌入时的 peer 依赖：`echarts` + `d3-geo` 必需；`react` + `react-dom` 仅用 React 组件时需要。

---

## 技术栈

React 18 · TypeScript · Vite · ECharts 5（`geo`）· d3-geo · Tailwind CSS（仅页面外壳——面板全内联
样式、零依赖）。

## 目录结构

```
geo-basemap-aligner/
├── index.html              # 应用入口
├── src/
│   ├── main.tsx            # 工具页面（加载默认底图 + 世界 geojson）
│   ├── GeoBasemapAligner.ts# 框架无关核心（DOM + ECharts + 面板）
│   ├── GeoAligner.tsx      # 核心的 React 薄封装
│   ├── geoLayer.ts         # ECharts geo 叠加层 helper
│   ├── projections.ts      # d3-geo 投影注册表 + makeProjection
│   ├── types.ts            # 公共类型
│   ├── index.ts            # 再导出（嵌入入口）
│   └── index.css           # Tailwind 页面外壳
├── public/                 # 默认底图 + 世界 geojson（静态资源）
├── vite.config.ts          # base:'./'，react + tailwind
└── tsconfig*.json          # project references（tsc -b）
```

## 部署

`npm run build` → 把 `dist/` 传到任意静态托管。`base: './'` 意味着放在域名根目录或子路径
（如 `https://tools.lijihui.top/tool/geo-basemap-aligner/`）都无需额外配置。

## 许可

MIT © dora-ljh
