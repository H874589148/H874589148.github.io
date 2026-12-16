import L from 'leaflet';
import type { LayerId, MapMarker } from '../../types/data';
import { staticUrl } from '../../services/static-url';

export const TILE_SIZE = 256;
export const MAP_SIZE: [number, number] = [24000, 20000];
export const MIN_ZOOM = 2;
export const MAX_ZOOM = 10;
export const MAX_NATIVE_ZOOM = 7;
export const DEFAULT_CENTER: [number, number] = [0, 0];
export const MAP_BOUNDS = L.latLngBounds([-5000, -6000], [5000, 6000]);

export function createMapCrs(): L.CRS {
  const crs = L.Util.extend({}, L.CRS.Simple) as L.CRS & { transformation: L.Transformation };
  crs.transformation = new L.Transformation(
    4 / TILE_SIZE,
    MAP_SIZE[0] / TILE_SIZE,
    4 / TILE_SIZE,
    MAP_SIZE[1] / TILE_SIZE,
  );
  return crs;
}

export function worldToLatLng(point: Pick<MapMarker, 'x' | 'z'>): L.LatLngExpression {
  return [point.z ?? 0, point.x ?? 0];
}

export function latLngToWorld(latlng: L.LatLng): { x: number; z: number } {
  return { x: latlng.lng, z: latlng.lat };
}

export function isMapped(marker: MapMarker): marker is MapMarker & { x: number; y: number; z: number; layer: LayerId } {
  return marker.x !== null && marker.y !== null && marker.z !== null && marker.layer !== null;
}

export function pointToMapUnit(x: number, z: number): string {
  const col = Math.max(0, Math.floor((x + 5000) / 1000));
  const row = Math.max(0, Math.floor((z + 4000) / 1000));
  return `${String.fromCharCode(65 + col)}-${String.fromCharCode(49 + row)}`;
}

export function availableLayers(game: 'totk' | 'botw'): LayerId[] {
  return game === 'totk' ? ['sky', 'surface', 'depths'] : ['surface'];
}

export function tileUrl(game: 'totk' | 'botw', layer: LayerId): string {
  return staticUrl(`/assets/maps/${game}/${layer}/{z}/{x}/{y}.webp`);
}

export function previewUrl(game: 'totk' | 'botw', layer: LayerId): string {
  return staticUrl(`/assets/maps/${game}/${layer}/preview.webp`);
}
