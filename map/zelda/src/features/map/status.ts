import type { KorokStats } from '../markers/statistics';
import type { LocationLabel } from '../../types/data';

export interface MapStatus {
  x: number;
  z: number;
  zoom: number;
  unit: string;
  region: string;
  visibleRegionLabels: LocationLabel[];
  stats: KorokStats;
}
