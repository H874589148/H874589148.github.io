import { describe, expect, it } from 'vitest';
import { calculateKorokStats, createMarkerIndex, searchMarkers } from '../src/features/markers/statistics';
import type { MapMarker } from '../src/types/data';

function korok(id: string, x: number, z: number, seedWeight = 1): MapMarker {
  return {
    id, game: 'totk', category: 'korok', layer: 'surface', name: id, nameEn: id,
    x, y: 0, z, region: 'test', regionZh: '测试', dlc: false, seedWeight,
    source: 'test', verification: 'verified', localizationStatus: 'reviewed',
  };
}

describe('呀哈哈空间统计', () => {
  const markers = [korok('a', 0, 0), korok('b', 100, 100, 2), korok('c', 3000, 3000)];

  it('地点与果实分开计数，搬运点为两颗', () => {
    expect(calculateKorokStats(markers, new Set(['b']))).toEqual({
      locations: 3, seeds: 4, discoveredLocations: 1, discoveredSeeds: 2,
      undiscoveredLocations: 2, undiscoveredSeeds: 2,
    });
  });

  it('RBush 只查询视野范围，统计不依赖渲染图标', () => {
    const index = createMarkerIndex(markers);
    const visible = searchMarkers(index, { west: -200, east: 200, south: -200, north: 200 });
    expect(visible.map((item) => item.marker.id).sort()).toEqual(['a', 'b']);
    expect(calculateKorokStats(visible.map((item) => item.marker), new Set()).seeds).toBe(3);
  });
});
