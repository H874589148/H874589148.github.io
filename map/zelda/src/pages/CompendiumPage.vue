<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AppDialog from '../components/AppDialog.vue';
import TranslationNote from '../components/TranslationNote.vue';
import { useAppStore } from '../stores/app';
import { useDataStore } from '../stores/data';
import type { CompendiumCategory, CompendiumEntry } from '../types/data';

const app = useAppStore();
const data = useDataStore();
const route = useRoute();
const router = useRouter();
const query = ref('');
const category = ref<'all' | CompendiumCategory>('all');
const visibleCount = ref(60);
const selected = ref<CompendiumEntry | null>(null);
const loading = ref(true);
const error = ref('');
const labels: Record<CompendiumCategory, string> = { creatures: '生物', monsters: '怪物', materials: '材料', equipment: '装备', treasure: '宝物' };
const dataset = computed(() => data.datasets[app.game]);
const entries = computed(() => dataset.value?.compendium.filter((entry) => {
  if (entry.dlc && !app.dlcEnabled) return false;
  if (category.value !== 'all' && entry.category !== category.value) return false;
  const term = query.value.trim().toLowerCase();
  return !term || `${entry.name} ${entry.nameEn} ${entry.entryId} ${entry.commonLocations.join(' ')} ${entry.commonLocationsEn?.join(' ') ?? ''}`.toLowerCase().includes(term);
}) ?? []);
const visibleEntries = computed(() => entries.value.slice(0, visibleCount.value));
const counts = computed(() => {
  const result: Record<string, number> = { all: 0 };
  for (const entry of dataset.value?.compendium ?? []) {
    if (entry.dlc && !app.dlcEnabled) continue;
    result.all += 1;
    result[entry.category] = (result[entry.category] ?? 0) + 1;
  }
  return result;
});

async function load(): Promise<void> {
  loading.value = true;
  error.value = '';
  try {
    await data.ensureCompendium(app.game);
    openFromRoute();
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : '图鉴数据加载失败';
  } finally {
    loading.value = false;
  }
}
function openFromRoute(): void {
  const id = route.query.entry;
  if (typeof id === 'string') selected.value = dataset.value?.compendium.find((entry) => entry.id === id) ?? null;
}
function select(entry: CompendiumEntry): void {
  selected.value = entry;
  void router.replace({ query: { entry: entry.id } });
}
function close(): void {
  selected.value = null;
  void router.replace({ query: {} });
}
function hideImage(event: Event): void {
  (event.target as HTMLImageElement).style.display = 'none';
}
watch(() => app.game, () => { category.value = 'all'; query.value = ''; close(); load(); });
watch([query, category, () => app.dlcEnabled], () => { visibleCount.value = 60; });
watch(() => route.query.entry, openFromRoute);
load();
</script>

<template>
  <section class="library-page compendium-page">
    <header class="library-hero">
      <div><span class="eyebrow">HYRULE COMPENDIUM</span><h1>海拉鲁图鉴</h1><p>{{ app.game === 'totk' ? '王国之泪 · 509 条' : `旷野之息 · ${app.dlcEnabled ? '389（含 DLC）' : '385（本体）'} 条` }} · 图片按浏览位置懒加载。</p></div>
      <label class="library-search"><span>⌕</span><input v-model="query" type="search" placeholder="搜索名称、编号或常见地点" aria-label="搜索海拉鲁图鉴"></label>
    </header>
    <div class="compendium-toolbar">
      <div class="category-tabs" aria-label="图鉴分类">
        <button type="button" :class="{ active: category === 'all' }" @click="category = 'all'">全部 <b>{{ counts.all ?? 0 }}</b></button>
        <button v-for="(label, id) in labels" :key="id" type="button" :class="{ active: category === id }" @click="category = id">{{ label }} <b>{{ counts[id] ?? 0 }}</b></button>
      </div>
      <label v-if="app.game === 'botw'" class="dlc-toggle"><input v-model="app.dlc.botw" type="checkbox"> 包含 4 条 DLC</label>
    </div>
    <p v-if="loading" class="empty-state">正在读取图鉴索引，不会预载全部图片…</p>
    <div v-else-if="error" class="error-state"><p>{{ error }}</p><button class="pad-button" type="button" @click="load">重试</button></div>
    <template v-else>
      <div class="result-summary">找到 {{ entries.length }} 条 · 当前显示 {{ visibleEntries.length }} 条<span>中文优先 · 保留英文对照与逐字段翻译来源</span></div>
      <div class="compendium-grid">
        <button v-for="entry in visibleEntries" :key="entry.id" class="compendium-card" type="button" @click="select(entry)">
          <span class="compendium-image"><i>{{ labels[entry.category].slice(0, 1) }}</i><img v-if="entry.image" :src="entry.image" :alt="entry.name" loading="lazy" decoding="async" @error="hideImage"><b v-if="entry.dlc">DLC</b></span>
          <span class="entry-number">编号 {{ String(entry.entryId).padStart(3, '0') }}</span><h2>{{ entry.name }}</h2><small class="entry-english">{{ entry.nameEn }}</small><p>{{ labels[entry.category] }}<span v-if="entry.commonLocations.length"> · {{ entry.commonLocations[0] }}</span></p>
        </button>
      </div>
      <p v-if="!entries.length" class="empty-state">没有符合当前分类与搜索条件的图鉴条目。</p>
      <button v-if="visibleCount < entries.length" class="load-more pad-button" type="button" @click="visibleCount += 60">再显示 60 条 <span>{{ visibleEntries.length }} / {{ entries.length }}</span></button>
    </template>
  </section>

  <AppDialog v-if="selected" :title="selected.name" :eyebrow="`${labels[selected.category]} · 编号 ${String(selected.entryId).padStart(3, '0')}`" @close="close">
    <article class="compendium-detail">
      <div class="compendium-detail-image"><img v-if="selected.image" :src="selected.image" :alt="selected.name" decoding="async" @error="hideImage"><span v-else>暂无本地图片</span></div>
      <div class="verification-tags"><span v-if="selected.dlc">扩展内容 DLC 2 · 英杰们的诗篇</span><span v-if="selected.localizationStatus === 'pending'" class="pending">中文对照待补齐</span></div>
      <p class="english-name">{{ selected.nameEn }}</p><p>{{ selected.description }}</p>
      <details class="english-reference"><summary>展开英文说明对照</summary><p lang="en">{{ selected.descriptionEn }}</p></details>
      <dl><div><dt>常见地点</dt><dd>{{ selected.commonLocations.join('、') || '原始资料未记录' }}<small v-if="selected.commonLocationsEn?.length" class="english-name">{{ selected.commonLocationsEn.join(' / ') }}</small></dd></div><div><dt>掉落物</dt><dd>{{ selected.drops.join('、') || '无／不适用' }}<small v-if="selected.dropsEn?.length" class="english-name">{{ selected.dropsEn.join(' / ') }}</small></dd></div><div><dt>资料来源</dt><dd>海拉鲁图鉴接口（Hyrule Compendium API）及游戏文本社区转储</dd></div></dl>
      <TranslationNote :evidence="selected.localization" />
      <RouterLink class="pad-button" to="/sources">查看素材与权利说明 ↗</RouterLink>
    </article>
  </AppDialog>
</template>
