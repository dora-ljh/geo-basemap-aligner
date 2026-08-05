/**
 * d3-geo 投影封装（搬自 guocheng-industry-map src/config/maps.ts，去掉 echarts/geojson
 * 注册等 app 专用部分，纯投影逻辑，无副作用）。
 *
 * echarts geo.projection 只要 { project, unproject }；d3 投影绝对 scale/translate 无所谓，
 * echarts 用 center+zoom 重新定位。
 */
import {
  geoMercator, geoEquirectangular, geoTransverseMercator,
  geoConicEqualArea, geoAlbers, geoConicConformal, geoConicEquidistant,
  geoNaturalEarth1, geoEqualEarth,
  geoAzimuthalEqualArea, geoAzimuthalEquidistant, geoStereographic, geoGnomonic, geoOrthographic,
} from 'd3-geo';
import type { GeoProjection } from 'd3-geo';

export type ProjKind =
  | 'none'
  | 'mercator'
  | 'equirectangular'
  | 'transverseMercator'
  | 'conicEqualArea'
  | 'albers'
  | 'conicConformal'
  | 'conicEquidistant'
  | 'naturalEarth1'
  | 'equalEarth'
  | 'azimuthalEqualArea'
  | 'azimuthalEquidistant'
  | 'stereographic'
  | 'gnomonic'
  | 'orthographic';

/** ProjKind → d3-geo 投影工厂。 */
export const PROJ_FACTORY: Record<Exclude<ProjKind, 'none'>, () => GeoProjection> = {
  mercator: geoMercator,
  equirectangular: geoEquirectangular,
  transverseMercator: geoTransverseMercator,
  conicEqualArea: geoConicEqualArea,
  albers: geoAlbers,
  conicConformal: geoConicConformal,
  conicEquidistant: geoConicEquidistant,
  naturalEarth1: geoNaturalEarth1,
  equalEarth: geoEqualEarth,
  azimuthalEqualArea: geoAzimuthalEqualArea,
  azimuthalEquidistant: geoAzimuthalEquidistant,
  stereographic: geoStereographic,
  gnomonic: geoGnomonic,
  orthographic: geoOrthographic,
};

/** 所有投影名（顺序即调试面板按钮顺序）。 */
export const PROJ_KINDS: ProjKind[] = ['none', ...Object.keys(PROJ_FACTORY) as Array<Exclude<ProjKind, 'none'>>];

/** 投影中文短标签（调试面板按钮文案）。 */
export const PROJ_LABELS: Record<ProjKind, string> = {
  none: '无投影',
  mercator: '墨卡托',
  equirectangular: '等距圆柱',
  transverseMercator: '横轴墨卡托',
  conicEqualArea: '等积圆锥',
  albers: 'Albers',
  conicConformal: '等角圆锥',
  conicEquidistant: '等距圆锥',
  naturalEarth1: 'NaturalEarth',
  equalEarth: 'EqualEarth',
  azimuthalEqualArea: '等积方位',
  azimuthalEquidistant: '等距方位',
  stereographic: '球极平面',
  gnomonic: '球心',
  orthographic: '正射',
};

/** 投影英文标签。 */
export const PROJ_LABELS_EN: Record<ProjKind, string> = {
  none: 'None',
  mercator: 'Mercator',
  equirectangular: 'Equirectangular',
  transverseMercator: 'Transverse Mercator',
  conicEqualArea: 'Conic Equal-Area',
  albers: 'Albers',
  conicConformal: 'Conic Conformal',
  conicEquidistant: 'Conic Equidistant',
  naturalEarth1: 'Natural Earth',
  equalEarth: 'Equal Earth',
  azimuthalEqualArea: 'Azimuthal Equal-Area',
  azimuthalEquidistant: 'Azimuthal Equidistant',
  stereographic: 'Stereographic',
  gnomonic: 'Gnomonic',
  orthographic: 'Orthographic',
};

/** echarts geo.projection 接口：经纬度 ↔ 平面坐标。 */
export interface GeoProjectionLike {
  project: (point: [number, number]) => [number, number];
  unproject: (point: [number, number]) => [number, number];
}

/**
 * 构建投影。
 * - kind：投影方式（默认等角墨卡托）。贴卫星/变形底图时在面板里逐个切换试，哪种最贴用哪种。
 * - rotate：中央经线（度）。0=标准；世界图太平洋居中约取 150——d3 在球面旋转层处理，
 *   不平移 geoJSON、无经度 wrap 接缝。
 */
export const makeProjection = (kind: ProjKind = 'mercator', rotate = 0) => {
  if (kind === 'none') {
    const identity = (point: [number, number]): [number, number] => [point[0], point[1]];
    const geoProjection: GeoProjectionLike = { project: identity, unproject: identity };
    return { proj: identity, geoProjection };
  }
  const factory = PROJ_FACTORY[kind] ?? geoMercator;
  const base = factory().rotate([-rotate, 0]);
  const project = (point: [number, number]) => base(point) as [number, number];
  const unproject = (point: [number, number]) => base.invert!(point) as [number, number];
  const geoProjection: GeoProjectionLike = { project, unproject };
  return { proj: project, geoProjection };
};
