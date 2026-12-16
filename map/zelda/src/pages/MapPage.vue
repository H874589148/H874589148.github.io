<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import MapView from '../features/map/MapView.vue';
import TranslationNote from '../components/TranslationNote.vue';
import type { MapStatus } from '../features/map/status';
import FilterPanel from '../features/markers/FilterPanel.vue';
import QuestList from '../features/markers/QuestList.vue';
import { useAppStore } from '../stores/app';
import { useDataStore } from '../stores/data';
import { useProgressStore } from '../stores/progress';
import type { LayerId, LocationLabel, MapMarker } from '../types/data';

const emit = defineEmits<{ fullscreen: []; help: []; manage: [] }>();
const route = useRoute();
const app = useAppStore();
const data = useDataStore();
const progress = useProgressStore();
const mapView = ref<InstanceType<typeof MapView>>();
const filterOpen = ref(window.innerWidth >= 960);
const questsOpen = ref(false);
const selected = ref<MapMarker | null>(null);
const lastKorok = ref<MapMarker | null>(null);
const toastVisible = ref(false);
const tileWarning = ref('');
const status = ref<MapStatus>({
  x: 0, z: 0, zoom: 3, unit: 'F-5', region: '海拉鲁', visibleRegionLabels: [],
  stats: { locations: 0, seeds: 0, discoveredLocations: 0, discoveredSeeds: 0, undiscoveredLocations: 0, undiscoveredSeeds: 0 },
});
let toastTimer: ReturnType<typeof setTimeout> | undefined;

// 参照游戏三层选择器截图重绘；非官方提取纹理，出处见来源页。
const layers: Array<{ id: LayerId; name: string; sub: string; path: string }> = [
  { id: 'sky', name: '空中', sub: 'SKY', path: 'M5 21h23c4 0 5-6 1-7-1-5-8-6-11-2-3-2-7 0-7 3-6-2-9 4-6 6ZM3 25h21v3H3zM23 7h7v2h-7z' },
  { id: 'surface', name: '地面', sub: 'SURFACE', path: 'M2 29 13 4l7 14 4-9 10 20H2Zm7-8h9l-5-10-4 10Zm12 2h7l-4-8-3 8Z' },
  { id: 'depths', name: '地底', sub: 'DEPTHS', path: 'M3 7h30l-5 10-3 12-4-13-3 16-5-17-4 9-3-10Z' },
];
const categoryNames = { shrine: '神庙', korok: '克洛格果实', mainQuest: '主剧情挑战', sideAdventure: '情节挑战', sideQuest: '迷你／支线任务', shrineQuest: '神庙挑战', dragonTear: '龙之泪', skyviewTower: '鸟望台／希卡塔', cave: '洞窟入口', dispenser: '左纳乌装置制造机', techLab: '古代研究所', village: '村庄与驿站', shop: '商店与服务设施', chasm: '深穴' };

function showToast(): void {
  toastVisible.value = true;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastVisible.value = false; }, 5500);
}
function korokToggled(marker: MapMarker): void {
  lastKorok.value = marker;
  showToast();
}
function undo(): void {
  progress.undo();
  showToast();
}
function openSelected(marker: MapMarker): void {
  selected.value = marker;
  questsOpen.value = false;
  toastVisible.value = false;
}
function command(command: 'fullscreen' | 'help' | 'escape' | 'map'): void {
  if (command === 'fullscreen') emit('fullscreen');
  else if (command === 'help') emit('help');
  else {
    selected.value = null;
    questsOpen.value = false;
    if (window.innerWidth < 960) filterOpen.value = false;
  }
}
function focusRegion(location: LocationLabel): void {
  mapView.value?.focusPosition(location.x, location.z);
  if (window.innerWidth < 700) filterOpen.value = false;
}
async function locateMarker(marker: MapMarker): Promise<void> {
  if (marker.x === null || !marker.layer) {
    openSelected(marker);
    return;
  }
  await nextTick();
  await mapView.value?.focusOn(marker);
  openSelected(marker);
}
function showTileWarning(message: string): void {
  tileWarning.value = message;
  setTimeout(() => { tileWarning.value = ''; }, 6500);
}
async function openRouteMarker(id: unknown): Promise<void> {
  if (typeof id !== 'string' || !id) return;
  const game = id.startsWith('botw-') ? 'botw' : id.startsWith('totk-') ? 'totk' : app.game;
  if (game !== app.game) app.setGame(game);
  try {
    const dataset = await data.ensureAllMarkers(game);
    const marker = dataset.markers.find((item) => item.id === id);
    if (marker) await locateMarker(marker);
  } catch (reason) {
    showTileWarning(`点位定位数据加载失败：${reason instanceof Error ? reason.message : '请稍后重试'}`);
  }
}
watch(() => route.query.marker, openRouteMarker, { immediate: true });
watch(() => route.query.search, (value) => {
  if (typeof value === 'string' && value) questsOpen.value = true;
}, { immediate: true });

onBeforeUnmount(() => clearTimeout(toastTimer));
defineExpose({ locateMarker, openSelected });
</script>

<template>
  <section class="map-page" aria-label="互动地图">
    <MapView ref="mapView" @select="openSelected" @korok-toggle="korokToggled" @status="status = $event" @command="command" @tile-warning="showTileWarning" />

    <nav class="layer-rail" aria-label="地图层级与缩放">
      <div class="layer-stack">
        <button v-for="item in layers" :key="item.id" type="button" :class="{ active: app.currentView.layer === item.id }" :disabled="app.game === 'botw' && item.id !== 'surface'" :title="app.game === 'botw' && item.id !== 'surface' ? '本作无此地图' : `切换到${item.name}`" @click="app.setLayer(item.id)"><span class="layer-glyph" aria-hidden="true"><svg viewBox="0 0 36 36" focusable="false"><path :d="item.path" fill="currentColor" fill-rule="evenodd" /></svg></span><strong>{{ item.name }}</strong><small>{{ item.sub }}</small></button>
      </div>
      <div class="zoom-stack">
        <button type="button" aria-label="放大地图" @click="mapView?.zoomIn()">＋</button>
        <button type="button" aria-label="缩小地图" @click="mapView?.zoomOut()">−</button>
        <button type="button" aria-label="复位地图" title="复位地图" @click="mapView?.reset()">⌂</button>
      </div>
    </nav>

    <button class="filter-fab pad-button" type="button" :aria-expanded="filterOpen" @click="filterOpen = !filterOpen"><span>筛选</span><b>☷</b></button>
    <FilterPanel v-if="filterOpen" class="map-filter" @close="filterOpen = false" @quests="questsOpen = true; filterOpen = false" @manage="emit('manage')" />
    <QuestList v-if="questsOpen" class="map-quests" @close="questsOpen = false" @select="openSelected" />

    <details v-if="status.visibleRegionLabels.length" class="region-tray">
      <summary>视野内地名 <span>{{ status.visibleRegionLabels.length }}</span></summary>
      <div><button v-for="location in status.visibleRegionLabels" :key="location.id" type="button" :title="`${location.nameEn} · ${location.localizationStatus === 'translated' ? '自行翻译，待复核' : '中文文本对照'}`" @click="focusRegion(location)">{{ location.name }}<small class="english-name">{{ location.nameEn }}</small></button></div>
    </details>

    <article v-if="selected" class="marker-detail" aria-live="polite">
      <button class="detail-close icon-button" type="button" aria-label="关闭点位详情" @click="selected = null">×</button>
      <span class="eyebrow">{{ categoryNames[selected.category] }}<b v-if="selected.dlc"> · DLC</b></span>
      <h2>{{ selected.name }}</h2>
      <p v-if="selected.nameEn !== selected.name" class="english-name">{{ selected.nameEn }}</p>
      <p v-if="selected.subtitle" class="marker-subtitle">{{ selected.subtitle }}<small v-if="selected.subtitleEn" class="english-name"> · {{ selected.subtitleEn }}</small></p>
      <p>{{ selected.description }}</p>
      <p v-if="selected.descriptionEn && selected.descriptionEn !== selected.subtitleEn" class="english-name">{{ selected.descriptionEn }}</p>
      <p v-if="selected.puzzleType">解谜类型：{{ selected.puzzleType }}<small v-if="selected.puzzleTypeEn" class="english-name"> · {{ selected.puzzleTypeEn }}</small></p>
      <dl><div><dt>区域</dt><dd>{{ selected.regionZh }}<small class="english-name"> · {{ selected.region }}</small></dd></div><div v-if="selected.x !== null"><dt>坐标</dt><dd>X {{ selected.x.toFixed(1) }} · Z {{ selected.z?.toFixed(1) }}</dd></div><div v-if="selected.category === 'korok'"><dt>果实</dt><dd>{{ selected.seedWeight }} 颗</dd></div></dl>
      <div class="verification-tags"><span :class="{ pending: selected.verification.includes('pending') }">{{ selected.verification.includes('pending') ? '部分资料待核验' : '坐标已核验' }}</span><span v-if="selected.localizationStatus === 'pending'" class="pending">中文译名待复核</span></div>
      <TranslationNote :evidence="selected.localization" />
      <div class="detail-actions"><button class="pad-button primary" type="button" @click="progress.toggle(selected.id, selected.game)">{{ progress.isDiscovered(selected.id, selected.game) ? '✓ 已完成／发现' : '标记完成／发现' }}</button><button v-if="selected.x !== null" class="pad-button" type="button" @click="locateMarker(selected)">定位</button><a v-if="selected.guideUrl" class="pad-button" :href="selected.guideUrl" target="_blank" rel="noopener noreferrer">攻略与来源 ↗</a></div>
    </article>

    <div v-if="toastVisible" class="action-toast" role="status"><span class="toast-check">✓</span><span>{{ progress.notice }}</span><button type="button" @click="undo">撤销</button><button v-if="lastKorok" type="button" @click="lastKorok && openSelected(lastKorok)">详情</button></div>
    <div v-if="tileWarning" class="tile-warning" role="status">{{ tileWarning }}</div>

    <footer class="map-statusbar">
      <div class="current-region"><span class="status-pulse" /><strong>{{ status.region }}</strong><small>{{ status.unit }}</small></div>
      <div class="coordinates"><span>X {{ status.x.toFixed(0) }}</span><span>Z {{ (-status.z).toFixed(0) }}</span><span>缩放 {{ status.zoom }}</span></div>
      <div class="korok-stats" aria-label="当前视野呀哈哈统计">
        <span><small>地点</small><b>{{ status.stats.discoveredLocations }}</b> / {{ status.stats.locations }}</span>
        <span><small>果实</small><b>{{ status.stats.discoveredSeeds }}</b> / {{ status.stats.seeds }}</span>
        <span class="remaining"><small>未发现</small>{{ status.stats.undiscoveredLocations }} 地 · {{ status.stats.undiscoveredSeeds }} 果</span>
      </div>
      <div class="control-hint">拖动平移 · 滚轮缩放 · <kbd>?</kbd> 帮助</div>
    </footer>
  </section>
</template>
