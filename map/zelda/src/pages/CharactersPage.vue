<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AppDialog from '../components/AppDialog.vue';
import { useAppStore } from '../stores/app';
import { useDataStore } from '../stores/data';
import type { Character } from '../types/data';

const app = useAppStore();
const data = useDataStore();
const route = useRoute();
const router = useRouter();
const query = ref('');
const selected = ref<Character | null>(null);
const loading = ref(true);
const error = ref('');
const characters = computed(() => data.characters.filter((character) => {
  if (character.game !== app.game) return false;
  const term = query.value.trim().toLowerCase();
  return !term || `${character.name} ${character.role} ${character.summary}`.toLowerCase().includes(term);
}));

async function load(): Promise<void> {
  loading.value = true;
  error.value = '';
  try {
    await data.ensureCharacters();
    openFromRoute();
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : '人物数据加载失败';
  } finally {
    loading.value = false;
  }
}
function openFromRoute(): void {
  const id = route.query.character;
  if (typeof id === 'string') selected.value = data.characters.find((character) => character.id === id) ?? null;
}
function select(character: Character): void {
  selected.value = character;
  void router.replace({ query: { character: character.id } });
}
function close(): void {
  selected.value = null;
  void router.replace({ query: {} });
}
async function openQuest(character: Character, questName: string): Promise<void> {
  const dataset = await data.ensureGame(character.game);
  const quest = dataset.markers.find((marker) => marker.nameEn.toLowerCase().replace(/[’‘]/g, "'") === questName.toLowerCase().replace(/[’‘]/g, "'"));
  app.setGame(character.game);
  close();
  await router.push({ name: 'map', query: quest ? { marker: quest.id } : { search: questName } });
}
watch(() => app.game, () => { query.value = ''; close(); });
watch(() => route.query.character, openFromRoute);
load();
</script>

<template>
  <section class="library-page characters-page">
    <header class="library-hero">
      <div><span class="eyebrow">HYRULE FIELD ARCHIVE</span><h1>主要人物</h1><p>{{ app.game === 'totk' ? '王国之泪' : '旷野之息' }}调查档案 · 非剧透摘要默认展示，关键剧情由你决定何时展开。</p></div>
      <label class="library-search"><span>⌕</span><input v-model="query" type="search" placeholder="搜索人物、身份或简介" aria-label="搜索人物"></label>
    </header>
    <div class="spoiler-banner"><span class="status-pulse" /><span>剧透保护</span><strong>{{ app.spoilersHidden ? '已开启' : '已关闭' }}</strong><button type="button" @click="app.spoilersHidden = !app.spoilersHidden">{{ app.spoilersHidden ? '保持隐藏' : '重新隐藏' }}</button></div>
    <p v-if="loading" class="empty-state">正在读取人物档案…</p>
    <div v-else-if="error" class="error-state"><p>{{ error }}</p><button class="pad-button" type="button" @click="load">重试</button></div>
    <div v-else class="character-grid">
      <button v-for="character in characters" :key="character.id" class="character-card" type="button" @click="select(character)">
        <span class="character-portrait" aria-hidden="true"><i>{{ character.name.slice(0, 1) }}</i><b /></span>
        <span class="eyebrow">{{ character.role }}</span><h2>{{ character.name }}</h2><p>{{ character.summary }}</p>
        <span class="character-footer">关联任务 {{ character.relatedQuests.length }} <b>查看档案 ›</b></span>
      </button>
      <p v-if="!characters.length" class="empty-state">没有符合搜索条件的人物。</p>
    </div>
    <p class="data-notice">人物简介为本项目中文原创摘要；未采用来源不明的立绘。角色与游戏设定权利归原权利方。</p>
  </section>

  <AppDialog v-if="selected" :title="selected.name" :eyebrow="selected.role" @close="close">
    <article class="character-detail">
      <div class="character-detail-heading"><span class="character-portrait large" aria-hidden="true"><i>{{ selected.name.slice(0, 1) }}</i><b /></span><div><span class="eyebrow">{{ selected.game === 'totk' ? '王国之泪 · TEARS OF THE KINGDOM' : '旷野之息 · BREATH OF THE WILD' }}</span><p>{{ selected.summary }}</p></div></div>
      <section class="spoiler-section"><h3>关键剧情档案</h3><p v-if="app.spoilersHidden" class="spoiler-cover">此段包含剧情剧透。<button class="pad-button" type="button" @click="app.spoilersHidden = false">显示剧透内容</button></p><p v-else>{{ selected.spoiler }}</p></section>
      <section><h3>关联任务</h3><div class="quest-links"><button v-for="(quest, index) in selected.relatedQuests" :key="quest" type="button" @click="openQuest(selected!, quest)">{{ selected.relatedQuestsZh?.[index] ?? quest }}<small lang="en">{{ quest }}</small><span>›</span></button></div><p class="data-notice">任务坐标尚未逐条复核；跳转后可查看清单与来源，不代表已生成地图位置。</p></section>
    </article>
  </AppDialog>
</template>
