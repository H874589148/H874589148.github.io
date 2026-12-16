import RBush, { type BBox } from 'rbush';
import type { LayerId, MapMarker } from '../../types/data';
import { isMapped } from '../map/coordinates';

export interface SpatialMarker extends BBox {
  marker: MapMarker & { x: number; y: number; z: number; layer: LayerId };
}

export interface KorokStats {
  locations: number;
  seeds: number;
  discoveredLocations: number;
  discoveredSeeds: number;
  undiscoveredLocations: number;
  undiscoveredSeeds: number;
}

export function createMarkerIndex(markers: MapMarker[]): RBush<SpatialMarker> {
  const index = new RBush<SpatialMarker>();
  index.load(markers.filter(isMapped).map((marker) => ({
    minX: marker.x,
    minY: marker.z,
    maxX: marker.x,
    maxY: marker.z,
    marker,
  })));
  return index;
}

export function searchMarkers(index: RBush<SpatialMarker>, bounds: { north: number; south: number; east: number; west: number }): SpatialMarker[] {
  return index.search({ minX: bounds.west, maxX: bounds.east, minY: bounds.south, maxY: bounds.north });
}

export function calculateKorokStats(markers: MapMarker[], discovered: ReadonlySet<string>): KorokStats {
  const koroks = markers.filter((marker) => marker.category === 'korok');
  const seeds = koroks.reduce((sum, marker) => sum + marker.seedWeight, 0);
  const discoveredKoroks = koroks.filter((marker) => discovered.has(marker.id));
  const discoveredSeeds = discoveredKoroks.reduce((sum, marker) => sum + marker.seedWeight, 0);
  return {
    locations: koroks.length,
    seeds,
    discoveredLocations: discoveredKoroks.length,
    discoveredSeeds,
    undiscoveredLocations: koroks.length - discoveredKoroks.length,
    undiscoveredSeeds: seeds - discoveredSeeds,
  };
}
