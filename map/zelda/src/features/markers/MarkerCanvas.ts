import L from 'leaflet';
import RBush from 'rbush';
import type { LocationLabel, MapMarker } from '../../types/data';
import { isMapped, worldToLatLng } from '../map/coordinates';
import { createMarkerIndex, searchMarkers, type SpatialMarker } from './statistics';
import { staticUrl } from '../../services/static-url';

interface HitRegion {
  x: number;
  y: number;
  radius: number;
  marker?: MapMarker;
  center?: L.LatLng;
  count?: number;
}

interface ScreenMarker {
  marker: MapMarker;
  point: L.Point;
}

const CATEGORY_COLORS: Record<string, string> = {
  mainQuest: '#eac965',
  sideAdventure: '#86d8e8',
  sideQuest: '#c8a7e8',
  shrineQuest: '#80d9b0',
};

const LOCATION_ICONS = {
  tower: 'tower.svg', oldTower: 'mapicon_tower.svg', cave: 'cave.png', chasm: 'chasm.png',
  dispenser: 'dispenser.svg', lab: 'mapicon_labo.svg', village: 'mapicon_village.svg',
  stable: 'mapicon_hatago.svg', shopArmor: 'mapicon_shop_bougu.svg',
  shopDye: 'mapicon_shop_color.svg', shopJewel: 'mapicon_shop_jewel.svg',
  shopInn: 'mapicon_shop_yadoya.svg', shopGeneral: 'mapicon_shop_yorozu.svg',
  drink: 'drink.svg', battery: 'battery.svg', star: 'star.svg', sword: 'sword.svg',
};

function loadImage(src: string): HTMLImageElement {
  const image = new Image();
  image.src = staticUrl(src);
  image.decoding = 'async';
  return image;
}

export class MarkerCanvas {
  private canvas: HTMLCanvasElement;
  private context: CanvasRenderingContext2D;
  private markers: MapMarker[] = [];
  private locations: LocationLabel[] = [];
  private index: RBush<SpatialMarker> = createMarkerIndex([]);
  private discovered: ReadonlySet<string> = new Set();
  private hitRegions: HitRegion[] = [];
  private frame = 0;
  private images: Record<string, HTMLImageElement> = {
    shrine: loadImage('/assets/icons/shrine.svg'),
    korok: loadImage('/assets/icons/korok.png'),
    dragonTear: loadImage('/assets/icons/tear.svg'),
    ...Object.fromEntries(Object.entries(LOCATION_ICONS).map(([key, filename]) => [key, loadImage(`/assets/icons/${filename}`)])),
  };
  private redrawHandler = () => this.scheduleDraw();
  private resizeHandler = () => {
    this.resize();
    this.scheduleDraw();
  };

  constructor(private map: L.Map) {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'marker-canvas';
    this.canvas.setAttribute('aria-hidden', 'true');
    const context = this.canvas.getContext('2d');
    if (!context) throw new Error('当前浏览器不支持 Canvas 标记层');
    this.context = context;
    map.getContainer().appendChild(this.canvas);
    map.on('move zoomend', this.redrawHandler);
    map.on('resize', this.resizeHandler);
    this.resize();
    for (const image of Object.values(this.images)) image.addEventListener('load', this.redrawHandler);
  }

  setData(markers: MapMarker[], locations: LocationLabel[]): void {
    this.markers = markers.filter(isMapped);
    this.locations = locations;
    this.canvas.dataset.markerCount = String(this.markers.length);
    this.index = createMarkerIndex(this.markers);
    this.scheduleDraw();
  }

  setDiscovered(discovered: ReadonlySet<string>): void {
    this.discovered = discovered;
    this.scheduleDraw();
  }

  hitTest(point: L.Point): HitRegion | null {
    let nearest: HitRegion | null = null;
    let distance = Number.POSITIVE_INFINITY;
    for (const region of this.hitRegions) {
      const current = Math.hypot(region.x - point.x, region.y - point.y);
      if (current <= region.radius + 7 && current < distance) {
        nearest = region;
        distance = current;
      }
    }
    return nearest;
  }

  scheduleDraw(): void {
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => this.draw());
  }

  private resize(): void {
    const size = this.map.getSize();
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.max(1, Math.round(size.x * ratio));
    this.canvas.height = Math.max(1, Math.round(size.y * ratio));
    this.canvas.style.width = `${size.x}px`;
    this.canvas.style.height = `${size.y}px`;
    this.context.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  private draw(): void {
    const size = this.map.getSize();
    this.context.clearRect(0, 0, size.x, size.y);
    this.hitRegions = [];
    if (!this.map.getContainer().isConnected) return;
    const bounds = this.map.getBounds().pad(0.15);
    const spatial = searchMarkers(this.index, { north: bounds.getNorth(), south: bounds.getSouth(), east: bounds.getEast(), west: bounds.getWest() });
    const screenMarkers: ScreenMarker[] = spatial.map(({ marker }) => ({
      marker,
      point: this.map.latLngToContainerPoint(worldToLatLng(marker)),
    })).filter(({ point }) => point.x >= -30 && point.y >= -30 && point.x <= size.x + 30 && point.y <= size.y + 30);
    const occupied: Array<{ x: number; y: number; width: number; height: number }> = [];
    if (this.map.getZoom() <= 3) this.drawClusters(screenMarkers, occupied);
    else this.drawMarkers(screenMarkers, occupied);
    this.drawLabels(occupied);
  }

  private drawClusters(markers: ScreenMarker[], occupied: Array<{ x: number; y: number; width: number; height: number }>): void {
    const groups: Array<ScreenMarker & { members: ScreenMarker[] }> = [];
    for (const item of markers) {
      const group = groups.find((candidate) => candidate.point.distanceTo(item.point) < 42);
      if (group) {
        group.members.push(item);
        const count = group.members.length;
        group.point = L.point(
          (group.point.x * (count - 1) + item.point.x) / count,
          (group.point.y * (count - 1) + item.point.y) / count,
        );
      } else groups.push({ ...item, members: [item] });
    }
    for (const group of groups) {
      if (group.members.length === 1) this.drawMarker(group.marker, group.point, occupied);
      else {
        const { x, y } = group.point;
        const context = this.context;
        context.beginPath();
        context.arc(x, y, 17, 0, Math.PI * 2);
        context.fillStyle = 'rgba(17, 40, 43, 0.94)';
        context.fill();
        context.lineWidth = 2;
        context.strokeStyle = '#d8c877';
        context.stroke();
        context.fillStyle = '#f5efd7';
        context.font = '600 11px system-ui';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillText(String(group.members.length), x, y + 0.5);
        const center = this.map.containerPointToLatLng(group.point);
        this.hitRegions.push({ x, y, radius: 20, center, count: group.members.length });
        occupied.push({ x: x - 21, y: y - 21, width: 42, height: 42 });
      }
    }
  }

  private drawMarkers(markers: ScreenMarker[], occupied: Array<{ x: number; y: number; width: number; height: number }>): void {
    for (const item of markers) this.drawMarker(item.marker, item.point, occupied);
  }

  private drawMarker(marker: MapMarker, point: L.Point, occupied: Array<{ x: number; y: number; width: number; height: number }>): void {
    const context = this.context;
    const { x, y } = point;
    const found = this.discovered.has(marker.id);
    const size = ['cave', 'chasm', 'dispenser'].includes(marker.category) ? 23 : marker.category === 'korok' ? 25 : 29;
    context.save();
    if (found) {
      context.globalAlpha = 0.58;
      context.filter = 'grayscale(0.9)';
    }
    const image = this.images[marker.icon ?? marker.category];
    if (image?.complete && image.naturalWidth) {
      context.drawImage(image, x - size / 2, y - size / 2, size, size);
    } else {
      context.beginPath();
      context.arc(x, y, size * 0.42, 0, Math.PI * 2);
      context.fillStyle = CATEGORY_COLORS[marker.category] ?? '#dce7d1';
      context.fill();
      context.lineWidth = 2;
      context.strokeStyle = '#18393b';
      context.stroke();
      context.fillStyle = '#173234';
      context.font = 'bold 12px system-ui';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      const glyphs: Record<string, string> = { shrine: '神', korok: '呀', dragonTear: '泪', skyviewTower: '塔', cave: '洞', dispenser: '造', techLab: '研', village: '村', shop: '店', chasm: '穴' };
      const glyph = glyphs[marker.category] ?? '任';
      context.fillText(glyph, x, y);
    }
    context.restore();
    if (found) {
      context.beginPath();
      context.arc(x + 9, y - 9, 7, 0, Math.PI * 2);
      context.fillStyle = '#173f39';
      context.fill();
      context.strokeStyle = '#eaf3cd';
      context.lineWidth = 1.5;
      context.stroke();
      context.beginPath();
      context.moveTo(x + 5.5, y - 9);
      context.lineTo(x + 8, y - 6.5);
      context.lineTo(x + 12.5, y - 12);
      context.stroke();
    }
    this.hitRegions.push({ x, y, radius: Math.max(16, size / 2), marker });
    occupied.push({ x: x - size / 2 - 2, y: y - size / 2 - 2, width: size + 4, height: size + 4 });
  }

  private drawLabels(occupied: Array<{ x: number; y: number; width: number; height: number }>): void {
    const zoom = this.map.getZoom();
    const labels = this.locations.filter((location) => {
      if (location.showLevel === 1) return zoom === 2;
      if (location.showLevel === 2) return zoom >= 3 && zoom <= 4;
      if (location.showLevel === 4) return zoom >= 5;
      return zoom >= 7;
    }).sort((a, b) => a.showLevel - b.showLevel);
    const context = this.context;
    for (const label of labels) {
      const point = this.map.latLngToContainerPoint([label.z, label.x]);
      if (point.x < 0 || point.y < 0 || point.x > this.map.getSize().x || point.y > this.map.getSize().y) continue;
      const fontSize = label.showLevel === 1 ? 17 : label.showLevel === 2 ? 14 : 12;
      context.font = `${label.showLevel <= 2 ? 600 : 500} ${fontSize}px "Noto Sans SC", system-ui, sans-serif`;
      const width = context.measureText(label.name).width;
      const rect = { x: point.x - width / 2 - 6, y: point.y - fontSize / 2 - 5, width: width + 12, height: fontSize + 10 };
      if (occupied.some((other) => rect.x < other.x + other.width && rect.x + rect.width > other.x && rect.y < other.y + other.height && rect.y + rect.height > other.y)) continue;
      context.fillStyle = 'rgba(22, 35, 32, 0.68)';
      context.fillRect(rect.x, rect.y, rect.width, rect.height);
      context.strokeStyle = 'rgba(238, 224, 181, 0.25)';
      context.lineWidth = 1;
      context.strokeRect(rect.x, rect.y, rect.width, rect.height);
      context.fillStyle = '#f0e6c9';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText(label.name, point.x, point.y + 0.5);
      occupied.push(rect);
    }
  }

  destroy(): void {
    cancelAnimationFrame(this.frame);
    this.map.off('move zoomend', this.redrawHandler);
    this.map.off('resize', this.resizeHandler);
    for (const image of Object.values(this.images)) image.removeEventListener('load', this.redrawHandler);
    this.canvas.remove();
  }
}
