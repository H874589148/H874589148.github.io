<script setup lang="ts">
import { computed, ref } from 'vue';
import { useAppStore } from '../../stores/app';
import { useDataStore } from '../../stores/data';
import { useProgressStore } from '../../stores/progress';
import type { MapMarker, MarkerCategory } from '../../types/data';

const emit = defineEmits<{ close: []; select: [marker: MapMarker] }>();
const app = useAppStore();
const data = useDataStore();
const progress = useProgressStore();
const query = ref('');
const category = ref<'all' | MarkerCategory>('all');
const labels: Partial<Record<MarkerCategory, string>> = { mainQuest: '主剧情', sideAdventure: '情节挑战', sideQuest: '迷你挑战', shrineQuest: '神庙挑战' };
const quests = computed(() => data.datasets[app.game]?.markers.filter((marker) => {
  if (!Object.keys(labels).includes(marker.category)) return false;
  if (category.value !== 'all' && marker.category !== category.value) return false;
  if (marker.dlc && !app.dlcEnabled) return false;
  const found = progress.isDiscovered(marker.id, app.game);
  if (app.discoveryFilter === 'discovered' && !found) return false;
  if (app.discoveryFilter === 'undiscovered' && found) return false;
  const haystack = `${marker.name} ${marker.nameEn} ${labels[marker.category]}`.toLowerCase();
  return haystack.includes(query.value.trim().toLowerCase());
}) ?? []);
</script>

<template>
  <section class="quest-drawer" aria-label="任务清单">
    <header class="panel-heading"><div><span class="eyebrow">ADVENTURE LOG</span><h2>任务清单</h2></div><button class="icon-button" type="button" aria-label="关闭任务清单" @click="emit('close')">×</button></header>
    <div class="quest-tools">
      <input v-model="query" type="search" placeholder="搜索任务名称或分类" aria-label="搜索任务">
      <select v-model="category" aria-label="任务分类"><option value="all">全部分类</option><option value="mainQuest">主剧情</option><option v-if="app.game === 'totk'" value="sideAdventure">情节挑战</option><option value="sideQuest">迷你／支线任务</option><option value="shrineQuest">神庙挑战</option></select>
    </div>
    <p class="data-notice">任务名称已核验；接受地点尚未逐条确认，因此不生成推测坐标。</p>
    <div class="quest-count">显示 {{ quests.length }} 条 · 勾选可独立保存完成状态</div>
    <div class="quest-list">
      <article v-for="quest in quests" :key="quest.id" class="quest-item" :class="{ completed: progress.isDiscovered(quest.id, app.game) }">
        <label :aria-label="`切换 ${quest.name} 完成状态`"><input type="checkbox" :checked="progress.isDiscovered(quest.id, app.game)" @change="progress.toggle(quest.id, app.game)"><span>✓</span></label>
        <button type="button" @click="emit('select', quest)"><small>{{ labels[quest.category] }}<b v-if="quest.dlc">DLC</b></small><strong>{{ quest.name }}</strong><span class="english-name">{{ quest.nameEn }}</span><span>{{ quest.regionZh }}</span></button>
      </article>
      <p v-if="!quests.length" class="empty-state">没有符合当前条件的任务。</p>
    </div>
  </section>
</template>
