import { POIS as ANDIJAN_POIS } from './andijan';
import { POIS as BUKHARA_POIS } from './bukhara';
import { POIS as FERGANA_POIS } from './fergana';
import { POIS as NAMANGAN_POIS } from './namangan';
import { POIS as NAVOI_POIS } from './navoi';
import { POIS as NUKUS_POIS } from './nukus';
import { POIS as QARSHI_POIS } from './qarshi';
import { POIS as SAMARKAND_POIS } from './samarkand';
import { POIS as TERMEZ_POIS } from './termez';
import { POIS as URGENCH_POIS } from './urgench';
import type { NeighborhoodPoi } from '@/lib/neighborhood/amenities';
import { TASHKENT_POIS } from '@/lib/neighborhood/tashkentPois';

/** Places (schools, clinics, parks, markets...) in every covered city. Cities are far apart, so one list is fine. */
export const ALL_POIS: NeighborhoodPoi[] = [
  ...TASHKENT_POIS,
  ...SAMARKAND_POIS,
  ...BUKHARA_POIS,
  ...NAMANGAN_POIS,
  ...ANDIJAN_POIS,
  ...FERGANA_POIS,
  ...QARSHI_POIS,
  ...NAVOI_POIS,
  ...NUKUS_POIS,
  ...TERMEZ_POIS,
  ...URGENCH_POIS,
];
