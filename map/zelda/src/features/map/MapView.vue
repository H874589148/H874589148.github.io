<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useAppStore } from '../../stores/app';
import { useDataStore } from '../../stores/data';
import { useProgressStore } from '../../stores/progress';
import type { LayerId, MapMarker } from '../../types/data';
import { MarkerCanvas } from '../markers/MarkerCanvas';
import { calculateKorokStats, createMarkerIndex, searchMarkers } from '../markers/statistics';
import {
  createMapCrs, DEFAULT_CENTER, latLngToWorld, MAP_BOUNDS, MAX_NATIVE_ZOOM, MAX_ZOOM,
  MIN_ZOOM, pointToMapUnit, previewUrl, tileUrl,
} from './coordinates';
import type { MapStatus } from './status';

const emit = defineEmits<{
  select: [marker: MapMarker];
  korokToggle: [marker: MapMarker];
  status: [status: MapStatus];
  command: [command: 'fullscreen' | 'help' | 'escape' | 'map'];
  tileWarning: [message: string];
}>();

const app = useAppStore();
const data = useDataStore();
const progress = useProgressStore();
const container = ref<HTMLDivElement>();
const loading = ref(true);
const regionLoading = ref(false);
const loadError = ref('');
let map: L.Map | undefined;
let tileLayer: L.TileLayer | undefined;
let preview: L.ImageOverlay | undefined;
let markerCanvas: MarkerCanvas | undefined;
let pointerStart: { x: number; y: number } | null = null;
let tileWarningShown = false;
let regionRevision = 0;

const dataset = computed(() => data.datasets[app.game]);
const layer = computed(() => app.currentView.layer);
const statusIndex = computed(() => createMarkerIndex(dataset.value?.markers ?? []));
const discovered = computed(() => new Set(progress.discovered[app.game]));
const visibleMarkers = computed(() => {
  if (app.allMarkersHidden || !dataset.value) return [];
  return dataset.value.markers.filter((marker) => {
    if (marker.layer !== layer.value || marker.x === null || marker.z === null) return false;
    if (!app.currentFilters[marker.category]) return false;
    if (marker.dlc && !app.dlcEnabled) return false;
    const found = discovered.value.has(marker.id);
    if (app.discoveryFilter === 'discovered' && !found) return false;
    if (app.discoveryFilter === 'undiscovered' && found) return false;
    return true;
  });
});
const visibleLocations = computed(() => dataset.value?.locations.filter((location) => location.layer === layer.value) ?? []);

function refreshMarkers(): void {
  markerCanvas?.setData(visibleMarkers.value, visibleLocations.value);
  markerCanvas?.setDiscovered(discovered.value);
}

function updateStatus(): void {
  if (!map || !dataset.value) return;
  const center = map.getCenter();
  const zoom = map.getZoom();
  const bounds = map.getBounds();
  const world = latLngToWorld(center);
  const koroks = searchMarkers(statusIndex.value, {
    north: bounds.getNorth(), south: bounds.getSouth(), east: bounds.getEast(), west: bounds.getWest(),
  }).map(({ marker }) => marker).filter((marker) => marker.category === 'korok' && marker.layer === layer.value);
  const regions = [...new Map(dataset.value.locations.filter((location) => {
    return location.layer === layer.value && location.showLevel <= 4 && bounds.contains([location.z, location.x]);
  }).map((location) => [location.name, location])).values()].slice(0, 16);
  const nearest = dataset.value.locations.filter((location) => location.layer === layer.value && location.showLevel === 1)
    .sort((a, b) => Math.hypot(a.x - world.x, a.z - world.z) - Math.hypot(b.x - world.x, b.z - world.z))[0];
  app.updateView([center.lat, center.lng], zoom);
  emit('status', {
    x: world.x,
    z: world.z,
    zoom,
    unit: pointToMapUnit(world.x, world.z),
    region: nearest?.name ?? '海拉鲁',
    visibleRegionLabels: regions,
    stats: calculateKorokStats(koroks, discovered.value),
  });
}

function addBaseLayers(): void {
  if (!map) return;
  tileLayer?.remove();
  preview?.remove();
  tileWarningShown = false;
  preview = L.imageOverlay(previewUrl(app.game, layer.value), MAP_BOUNDS, { interactive: false, pane: 'tilePane' }).addTo(map);
  preview.on('error', () => emit('tileWarning', '真实地图预览加载失败，请检查本地素材是否完整。'));
  tileLayer = L.tileLayer(tileUrl(app.game, layer.value), {
    minZoom: MIN_ZOOM,
    maxZoom: MAX_ZOOM,
    maxNativeZoom: MAX_NATIVE_ZOOM,
    bounds: MAP_BOUNDS,
    keepBuffer: 1,
    updateWhenIdle: L.Browser.mobile,
    errorTileUrl: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg"/%3E',
  }).addTo(map);
  tileLayer.on('tileerror', () => {
    if (!tileWarningShown) {
      tileWarningShown = true;
      emit('tileWarning', '部分高倍瓦片尚未本地化，当前区域保留真实低清预览。');
    }
  });
}

function markerClicked(marker: MapMarker): void {
  if (marker.category === 'korok') {
    progress.toggle(marker.id, app.game);
    emit('korokToggle', marker);
    updateStatus();
  } else emit('select', marker);
}

function onMapClick(event: L.LeafletMouseEvent): void {
  if (!map) return;
  const original = event.originalEvent;
  if (pointerStart && Math.hypot(original.clientX - pointerStart.x, original.clientY - pointerStart.y) > 6) return;
  const hit = markerCanvas?.hitTest(event.containerPoint);
  if (hit?.marker) {
    markerClicked(hit.marker);
    return;
  }
  if (hit?.center && hit.count) {
    map.setView(hit.center, Math.min(MAX_ZOOM, map.getZoom() + 1));
    return;
  }
  map.setZoomAround(event.latlng, Math.min(MAX_ZOOM, map.getZoom() + 1));
}

function onPointerDown(event: PointerEvent): void {
  pointerStart = { x: event.clientX, y: event.clientY };
}

function onKeyDown(event: KeyboardEvent): void {
  if (!map) return;
  const target = event.target as HTMLElement | null;
  if (target?.matches('input, textarea, select, [contenteditable="true"]')) return;
  const key = event.key.toLowerCase();
  const moves: Record<string, [number, number]> = {
    w: [0, -90], arrowup: [0, -90], s: [0, 90], arrowdown: [0, 90],
    a: [-90, 0], arrowleft: [-90, 0], d: [90, 0], arrowright: [90, 0],
  };
  if (moves[key]) {
    event.preventDefault();
    map.panBy(moves[key], { animate: !app.reducedMotion });
  } else if (['+', '=', '-', '_'].includes(key)) {
    event.preventDefault();
    map.setZoom(map.getZoom() + (['+', '='].includes(key) ? 1 : -1));
  } else if (['1', '2', '3'].includes(key)) {
    event.preventDefault();
    app.setLayer((['sky', 'surface', 'depths'] as LayerId[])[Number(key) - 1]);
  } else if (key === 'm') emit('command', 'map');
  else if (key === 'f') emit('command', 'fullscreen');
  else if (key === 'escape') emit('command', 'escape');
  else if (key === '?') emit('command', 'help');
}

async function refreshVisibleRegions(): Promise<void> {
  if (!map || !dataset.value) return;
  const revision = ++regionRevision;
  const game = app.game;
  const currentLayer = layer.value;
  const bounds = map.getBounds().pad(0.2);
  regionLoading.value = true;
  try {
    await data.ensureRegions(game, currentLayer, {
      west: bounds.getWest(), east: bounds.getEast(), south: bounds.getSouth(), north: bounds.getNorth(),
    });
    if (revision === regionRevision) refreshMarkers();
  } catch (error) {
    if (revision === regionRevision) {
      emit('tileWarning', `视野点位加载失败：${error instanceof Error ? error.message : '请检查网络后重试'}`);
    }
  } finally {
    if (revision === regionRevision) regionLoading.value = false;
  }
}

async function onViewChange(): Promise<void> {
  await refreshVisibleRegions();
  updateStatus();
}

async function ensureAndRefresh(): Promise<void> {
  const game = app.game;
  loading.value = true;
  loadError.value = '';
  try {
    await data.ensureGame(game);
    if (!map || game !== app.game) return;
    addBaseLayers();
    map.setView(app.currentView.center, app.currentView.zoom, { animate: false });
    await refreshVisibleRegions();
    refreshMarkers();
    updateStatus();
  } catch (error) {
    if (game === app.game) loadError.value = error instanceof Error ? error.message : '地图数据加载失败';
  } finally {
    if (game === app.game) loading.value = false;
  }
}

async function focusOn(marker: MapMarker): Promise<void> {
  if (marker.game !== app.game || marker.x === null || marker.z === null || !marker.layer) return;
  if (marker.layer !== layer.value) app.setLayer(marker.layer);
  await nextTick();
  focusPosition(marker.x, marker.z);
}

function focusPosition(x: number, z: number): void {
  if (!map) return;
  map.setView([z, x], Math.max(5, map.getZoom()), { animate: !app.reducedMotion });
}

function zoomIn(): void { map?.zoomIn(); }
function zoomOut(): void { map?.zoomOut(); }
function reset(): void {
  app.resetView();
  addBaseLayers();
  map?.setView(DEFAULT_CENTER, 3);
}

onMounted(async () => {
  if (!container.value) return;
  map = L.map(container.value, {
    crs: createMapCrs(),
    center: DEFAULT_CENTER,
    zoom: app.currentView.zoom,
    minZoom: MIN_ZOOM,
    maxZoom: MAX_ZOOM,
    maxBounds: MAP_BOUNDS,
    maxBoundsViscosity: 0.9,
    attributionControl: false,
    zoomControl: false,
    doubleClickZoom: false,
    keyboard: false,
    preferCanvas: true,
    zoomAnimation: !app.reducedMotion,
    fadeAnimation: !app.reducedMotion,
  });
  markerCanvas = new MarkerCanvas(map);
  map.on('click', onMapClick);
  map.on('moveend zoomend', onViewChange);
  map.getContainer().addEventListener('pointerdown', onPointerDown, { passive: true });
  window.addEventListener('keydown', onKeyDown);
  await ensureAndRefresh();
});

watch(() => app.game, ensureAndRefresh);
watch(layer, async () => {
  addBaseLayers();
  refreshMarkers();
  updateStatus();
  await refreshVisibleRegions();
  updateStatus();
});
watch(visibleMarkers, refreshMarkers);
watch(visibleLocations, refreshMarkers);
watch(discovered, () => {
  markerCanvas?.setDiscovered(discovered.value);
  updateStatus();
});
watch(() => app.reducedMotion, (reduced) => {
  if (map) {
    map.options.zoomAnimation = !reduced;
    map.options.fadeAnimation = !reduced;
  }
});

onBeforeUnmount(() => {
  regionRevision += 1;
  window.removeEventListener('keydown', onKeyDown);
  map?.getContainer().removeEventListener('pointerdown', onPointerDown);
  markerCanvas?.destroy();
  map?.remove();
  map = undefined;
});

defineExpose({ focusOn, focusPosition, zoomIn, zoomOut, reset });
</script>

<template>
  <div class="map-stage">
    <div ref="container" class="leaflet-map" role="application" aria-label="海拉鲁互动地图。拖动平移，滚轮或双指缩放，轻点空白处放大。" />
    <div v-if="loading" class="map-loading" role="status">
      <span class="loading-ring" />
      <strong>正在读取海拉鲁地图数据</strong>
      <small>真实瓦片与点位仅在需要时加载</small>
    </div>
    <div v-else-if="loadError" class="map-loading map-error" role="alert">
      <strong>地图资源未能加载</strong>
      <p>{{ loadError }}</p>
      <button class="pad-button" type="button" @click="ensureAndRefresh">重新读取</button>
    </div>
    <div v-if="regionLoading && !loading && !loadError" class="region-loading" role="status">正在加载当前视野点位…</div>
  </div>
</template>

<style scoped>
.map-stage,
.leaflet-map {
  position: absolute;
  inset: 0;
  overflow: hidden;
}

.leaflet-map {
  background: #142526;
  color: #26332f;
  touch-action: none;
}

.map-loading {
  position: absolute;
  inset: 0;
  z-index: 900;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 0.8rem;
  padding: 2rem;
  color: #dce9d7;
  text-align: center;
  background: rgba(12, 27, 29, 0.9);
}

.map-loading small { color: #91aaa3; }
.map-error p { max-width: 36rem; color: #edc8ad; }
.region-loading {
  position: absolute;
  top: 0.75rem;
  left: 50%;
  z-index: 850;
  padding: 0.45rem 0.8rem;
  border: 1px solid rgba(148, 219, 200, 0.35);
  border-radius: 999px;
  color: #dce9d7;
  font-size: 0.75rem;
  background: rgba(12, 27, 29, 0.88);
  transform: translateX(-50%);
  pointer-events: none;
}
.loading-ring {
  width: 44px;
  height: 44px;
  border: 2px solid rgba(148, 219, 200, 0.2);
  border-top-color: #a4e5d0;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }
</style>
