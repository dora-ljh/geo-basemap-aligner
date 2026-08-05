import type { CSSProperties } from 'react';
import type { ProjKind } from './projections';

/** 面板语言。 */
export type Lang = 'en' | 'zh';

/** 一组对齐参数（调好后复制出来即这套值）。 */
export interface AlignParams {
  /** 投影方式；'none' 表示使用 ECharts 默认经纬度映射，不设置自定义投影。 */
  projection: ProjKind;
  /** 地图中心经纬度 [lon, lat] */
  center: [number, number];
  /** echarts geo 缩放级别 */
  zoom: number;
  /** 中央经线（度），世界图太平洋居中常用 ~150 */
  rotate: number;
  /** 投影完成后的横向拉伸系数，默认 1 */
  stretchX: number;
  /** 投影完成后的纵向拉伸系数，默认 1 */
  stretchY: number;
}

export interface GeoAlignerProps {
  /** 默认底图 URL / dataURL；可空，运行时通过面板加载（拖拽/文件/URL）。 */
  baseImage?: string;
  /** 底图 object-fit，默认 'fill'。按设置的大小保持比例时用 'contain'/'cover'。面板可实时切。 */
  baseImageFit?: 'fill' | 'contain' | 'cover' | 'none' | 'scale-down';
  /** 底图额外样式（自定义大小/定位等），合并到底图 <img> 上。 */
  baseImageStyle?: CSSProperties;
  /** 叠加渲染的地图要素（GeoJSON FeatureCollection），用于跟底图对齐参照。 */
  geojson: GeoJSON.GeoJSON;
  /** echarts registerMap 用的名字，多个实例需唯一，默认 'aligner-map'。 */
  mapName?: string;
  /** 舞台宽（px）；不传则填满父容器。 */
  width?: number;
  /** 舞台高（px）；不传则填满父容器。 */
  height?: number;
  /** 初始对齐参数（缺省字段用内置默认补齐）。 */
  initial?: Partial<AlignParams>;
  /** 叠加层区域填充初始透明度 0~1，默认 0.3（边界保持实色）。 */
  overlayOpacity?: number;
  /** 叠加层颜色（边界实色 + 区域填充按透明度），默认 '#ff2d55'。 */
  overlayColor?: string;
  /** 面板语言，默认 'zh'；面板内可切换。 */
  lang?: Lang;
  /** 全局自适应：开启后把整个舞台缩放进可视区完整显示（调试面板不缩放）。默认 false，面板内可切。 */
  globalFit?: boolean;
  /** 参数变化时回调（拖拽/输入/切投影都会触发）。 */
  onChange?: (params: AlignParams) => void;
  className?: string;
  style?: CSSProperties;
}
