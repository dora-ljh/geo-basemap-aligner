/**
 * 框架无关的 echarts geo 叠加层：在 host 上初始化半透明 echarts geo，开启 roam（拖拽/滚轮），
 * 提供 apply(params) 重建投影并重设 geo；roam 后用反投影把 center 回算成经纬度回吐。
 * 不依赖 React，供 GeoBasemapAligner（命令式核心）使用。
 */
import * as echarts from 'echarts/core';
import { MapChart } from 'echarts/charts';
import { GeoComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import { makeProjection, type GeoProjectionLike } from './projections';
import type { AlignParams } from './types';

// registerMap 的实现随 MapChart 注入，必须先 use（模块级执行一次）
echarts.use([MapChart, GeoComponent, CanvasRenderer]);

/** #hex(3/6 位) → rgba 字符串；非 hex 原样返回。 */
export function hexToRgba(color: string, alpha: number): string {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color.trim());
  if (!m) return color;
  let hex = m[1];
  if (hex.length === 3) hex = hex.split('').map((c) => c + c).join('');
  const n = parseInt(hex, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

interface LayerOptions {
  mapName: string;
  overlayColor: string;
  /** roam 后回吐当前 [lon,lat] 与 zoom */
  onRoam: (lonlat: [number, number], zoom: number) => void;
}

export interface GeoLayer {
  setMap: (geojson: GeoJSON.GeoJSON) => void;
  apply: (p: AlignParams, fillOpacity: number) => void;
  setOverlayColor: (color: string) => void;
  resize: () => void;
  dispose: () => void;
}

export function createGeoLayer(host: HTMLElement, options: LayerOptions): GeoLayer {
  const { mapName, onRoam } = options;
  let overlayColor = options.overlayColor;
  const chart = echarts.init(host);
  let proj: GeoProjectionLike | null = null;
  let usesProjection = true;
  let last: { p: AlignParams; fillOpacity: number } | null = null;

  const handleRoam = () => {
    const opt = chart.getOption() as { geo?: Array<{ center: number[]; zoom: number }> };
    const g = opt.geo?.[0];
    if (!g) return;
    const [lo, la] = usesProjection && proj
      ? proj.unproject([g.center[0], g.center[1]])
      : [g.center[0], g.center[1]];
    onRoam([lo, la], Number(g.zoom));
  };
  chart.on('georoam', handleRoam);

  const ro = new ResizeObserver(() => chart.resize());
  ro.observe(host);

  const apply = (p: AlignParams, fillOpacity: number) => {
    last = { p, fillOpacity };
    usesProjection = p.projection !== 'none';
    const geoProjection = usesProjection
      ? makeProjection(p.projection, p.rotate).geoProjection
      : null;
    proj = geoProjection;
    host.style.transformOrigin = '50% 50%';
    host.style.transform = `scale(${p.stretchX}, ${p.stretchY})`;
    chart.setOption({
      geo: {
        map: mapName,
        roam: true,
        ...(geoProjection ? { projection: geoProjection } : {}),
        center: geoProjection ? geoProjection.project(p.center) as number[] : p.center,
        zoom: p.zoom,
        itemStyle: {
          areaColor: hexToRgba(overlayColor, fillOpacity),
          borderColor: overlayColor,
          borderWidth: 1,
          opacity: 1,
        },
        emphasis: { disabled: true },
        select: { disabled: true },
        label: { show: false },
      },
      series: [],
    }, { notMerge: true });
  };

  return {
    setMap(geojson) {
      echarts.registerMap(mapName, geojson as never);
    },
    apply,
    setOverlayColor(color) {
      overlayColor = color;
      if (last) apply(last.p, last.fillOpacity);
    },
    resize() { chart.resize(); },
    dispose() {
      ro.disconnect();
      chart.off('georoam', handleRoam);
      chart.dispose();
    },
  };
}
