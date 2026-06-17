export { default as GeoAligner } from './GeoAligner';
export { GeoBasemapAligner } from './GeoBasemapAligner';
export type { GeoBasemapAlignerOptions } from './GeoBasemapAligner';
export {
  makeProjection,
  PROJ_FACTORY,
  PROJ_KINDS,
  PROJ_LABELS,
  PROJ_LABELS_EN,
} from './projections';
export type { ProjKind, GeoProjectionLike } from './projections';
export type { AlignParams, GeoAlignerProps, Lang } from './types';
