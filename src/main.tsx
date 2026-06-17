/**
 * 工具站入口：加载默认 NASA Blue Marble 底图 + 世界国界 geojson，渲染 <GeoAligner>。
 * 底图/国界文件放在 public/，部署时随站点一起发布。
 */
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { GeoAligner, type AlignParams } from './index';
import './index.css';

// base 前缀：dev 为 '/'，构建（base:'./'）部署到任意子路径都正确解析
const BASE = import.meta.env.BASE_URL;
// 默认底图：Blue Marble（压缩到 4096×2048 等距圆柱）
const BLUE_MARBLE = `${BASE}world-bluemarble.jpg`;

function App() {
  const [geojson, setGeojson] = useState<GeoJSON.GeoJSON | null>(null);
  const [, setParams] = useState<AlignParams | null>(null);

  useEffect(() => {
    fetch(`${BASE}countries.json`)
      .then((r) => r.json())
      .then(setGeojson)
      .catch((e) => console.error('加载 geojson 失败', e));
  }, []);

  if (!geojson) {
    return <div style={{ color: '#fff', padding: 24 }}>加载世界 geojson…</div>;
  }

  return (
    <div style={{ width: '100vw', height: '100vh', background: '#000' }}>
      {/* 全屏容器 + globalFit：舞台自动取底图比例并缩放居中，无需写死宽高比 */}
      <GeoAligner baseImage={BLUE_MARBLE} geojson={geojson} globalFit onChange={setParams} />
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
