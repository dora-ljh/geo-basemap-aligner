/**
 * React 封装：内部 new GeoBasemapAligner（命令式核心）挂到一个容器 div 上。
 * UI / echarts / 拖拽 / i18n 等全部逻辑都在命令式核心里，这里只做生命周期桥接。
 */
import { useEffect, useRef } from 'react';
import { GeoBasemapAligner } from './GeoBasemapAligner';
import type { GeoAlignerProps } from './types';

function GeoAligner(props: GeoAlignerProps) {
  const {
    baseImage, baseImageFit, geojson, overlayColor, lang, globalFit,
  } = props;
  const hostRef = useRef<HTMLDivElement>(null);
  const instRef = useRef<GeoBasemapAligner | null>(null);
  const propsRef = useRef(props);
  propsRef.current = props;

  // 构造一次（onChange 用 ref 透传最新回调，避免每次 render 重建实例）
  useEffect(() => {
    if (!hostRef.current) return undefined;
    const inst = new GeoBasemapAligner(hostRef.current, {
      ...propsRef.current,
      onChange: (p) => propsRef.current.onChange?.(p),
    });
    instRef.current = inst;
    return () => {
      inst.destroy();
      instRef.current = null;
    };
  }, []);

  // 关键 props 变化时增量更新（容器尺寸/className/style 由核心在构造时设置）
  useEffect(() => { instRef.current?.update({ baseImage }); }, [baseImage]);
  useEffect(() => { if (baseImageFit) instRef.current?.update({ baseImageFit }); }, [baseImageFit]);
  useEffect(() => { if (geojson) instRef.current?.update({ geojson }); }, [geojson]);
  useEffect(() => { if (overlayColor) instRef.current?.update({ overlayColor }); }, [overlayColor]);
  useEffect(() => { if (lang) instRef.current?.update({ lang }); }, [lang]);
  useEffect(() => { if (globalFit !== undefined) instRef.current?.update({ globalFit }); }, [globalFit]);

  return <div ref={hostRef} />;
}

export default GeoAligner;
