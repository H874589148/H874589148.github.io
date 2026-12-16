<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import Fuse from 'fuse.js';
import AppDialog from './AppDialog.vue';
import { useAppStore } from '../stores/app';
import { useDataStore } from '../stores/data';
import type { Character, CompendiumEntry, MapMarker } from '../types/data';

const emit = defineEmits<{
  close: [];
  marker: [marker: MapMarker];
  compendium: [entry: CompendiumEntry];
  character: [character: Character];
}>();
type SearchItem =
  | { kind: 'marker'; id: string; name: string; subtitle: string; pending: boolean; value: MapMarker }
  | { kind: 'compendium'; id: string; name: string; subtitle: string; pending: boolean; value: CompendiumEntry }
  | { kind: 'character'; id: string; name: string; subtitle: string; pending: boolean; value: Character };

const app = useAppStore();
const data = useDataStore();
const query = ref('');
const input = ref<HTMLInputElement>();
const items = ref<SearchItem[]>([]);
const loading = ref(true);
const error = ref('');
let prepareRevision = 0;

const fuse = computed(() => new Fuse(items.value, {
  keys: [{ name: 'name', weight: 0.7 }, 'value.nameEn', 'value.regionZh', 'value.region', 'value.commonLocations', 'value.commonLocationsEn', 'value.entryId', 'subtitle'],
  threshold: 0.34,
  ignoreLocation: true,
}));
const results = computed(() => {
  const term = query.value.trim();
  if (!term) return items.value.filter((item) => item.kind === 'marker' && (item.value as MapMarker).category === 'shrine').slice(0, 8);
  return fuse.value.search(term).slice(0, 24).map((result) => result.item);
});

async function prepare(): Promise<void> {
  const revision = ++prepareRevision;
  const game = app.game;
  loading.value = true;
  error.value = '';
  try {
    const [, dataset] = await Promise.all([
      data.ensureAllMarkers(game), data.ensureCompendium(game), data.ensureCharacters(),
    ]);
    if (revision !== prepareRevision) return;
    items.value = [
      ...dataset.markers.map((value): SearchItem => ({ kind: 'marker', id: value.id, name: value.name, subtitle: `${value.regionZh} · ${value.layer ? '地图点位' : '任务清单'}`, pending: value.localizationStatus !== 'reviewed', value })),
      ...dataset.compendium.filter((entry) => !entry.dlc || app.dlcEnabled).map((value): SearchItem => ({ kind: 'compendium', id: value.id, name: value.name, subtitle: `海拉鲁图鉴 · #${value.entryId}`, pending: value.localizationStatus !== 'reviewed', value })),
      ...data.characters.filter((character) => character.game === game).map((value): SearchItem => ({ kind: 'character', id: value.id, name: value.name, subtitle: `主要人物 · ${value.role}`, pending: false, value })),
    ];
    await nextTick();
    input.value?.focus();
  } catch (reason) {
    if (revision === prepareRevision) error.value = reason instanceof Error ? reason.message : '搜索数据加载失败';
  } finally {
    if (revision === prepareRevision) loading.value = false;
  }
}

function choose(item: SearchItem): void {
  if (item.kind === 'marker') emit('marker', item.value as MapMarker);
  else if (item.kind === 'compendium') emit('compendium', item.value as CompendiumEntry);
  else emit('character', item.value as Character);
  emit('close');
}
watch(() => app.game, prepare);
prepare();
</script>

<template>
  <AppDialog title="全局搜索" eyebrow="PURAH PAD SEARCH" wide @close="emit('close')">
    <div class="global-search">
      <label class="search-field"><span>⌕</span><input ref="input" v-model="query" type="search" placeholder="搜索名称、编号、区域或任务…" aria-label="全局搜索关键词"><kbd>Esc</kbd></label>
      <p class="search-scope">当前检索：{{ app.game === 'totk' ? '王国之泪' : '旷野之息' }} · 支持中文、英文名与图鉴编号模糊搜索</p>
      <p v-if="loading" class="empty-state">正在建立当前游戏的搜索索引…</p>
      <p v-else-if="error" class="error-state">{{ error }} <button type="button" @click="prepare">重试</button></p>
      <div v-else class="search-results">
        <button v-for="item in results" :key="`${item.kind}-${item.id}`" type="button" @click="choose(item)">
          <span class="search-kind">{{ item.kind === 'marker' ? '地图／任务' : item.kind === 'compendium' ? '图鉴' : '人物' }}</span>
          <strong>{{ item.name }}<small v-if="'nameEn' in item.value" class="english-name"> · {{ item.value.nameEn }}</small></strong><small>{{ item.subtitle }}</small><i v-if="item.pending">含自行翻译／待复核</i><b>›</b>
        </button>
        <p v-if="!results.length" class="empty-state">没有找到匹配条目。可尝试英文名、区域名或图鉴编号。</p>
      </div>
    </div>
  </AppDialog>
</template>
