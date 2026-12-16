import { describe, expect, it } from 'vitest';
import L from 'leaflet';
import { createMapCrs, latLngToWorld, pointToMapUnit, worldToLatLng } from '../src/features/map/coordinates';

const calibrationPoints = [
  { name: '中央海拉鲁', x: 0, z: 0 },
  { name: '初始台地', x: -780, z: 1660 },
  { name: '海布拉山脉', x: -3100, z: -2700 },
  { name: '阿卡莱高原', x: 3900, z: -2600 },
  { name: '费罗尼草原', x: 1700, z: 3300 },
];

describe('真实地图坐标管线', () => {
  it('五个校准点与 z3 原生瓦片像素空间一致', () => {
    const crs = createMapCrs();
    for (const point of calibrationPoints) {
      const projected = crs.latLngToPoint(L.latLng(worldToLatLng(point)), 3);
      expect(projected.x, point.name).toBeCloseTo((point.x + 6000) / 8, 7);
      expect(projected.y, point.name).toBeCloseTo((point.z + 5000) / 8, 7);
      const restored = latLngToWorld(crs.pointToLatLng(projected, 3));
      expect(restored.x, point.name).toBeCloseTo(point.x, 7);
      expect(restored.z, point.name).toBeCloseTo(point.z, 7);
    }
  });

  it('地图单元与坐标方向稳定', () => {
    expect(pointToMapUnit(0, 0)).toBe('F-5');
    expect(worldToLatLng({ x: 120, z: -340 })).toEqual([-340, 120]);
  });
});
