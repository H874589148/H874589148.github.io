<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import MapPage from './pages/MapPage.vue';
import GlobalSearch from './components/GlobalSearch.vue';
import ProgressManager from './components/ProgressManager.vue';
import HelpDialog from './components/HelpDialog.vue';
import { useAppStore } from './stores/app';
import { useDataStore } from './stores/data';
import { useProgressStore } from './stores/progress';
import { saveState } from './services/storage';
import { staticUrl } from './services/static-url';
import type { Character, CompendiumEntry, GameId, MapMarker, PersistedState } from './types/data';

const app = useAppStore();
const data = useDataStore();
const progress = useProgressStore();
const route = useRoute();
const router = useRouter();
const mapPage = ref<InstanceType<typeof MapPage>>();
const searchOpen = ref(false);
const helpOpen = ref(false);
const manageOpen = ref(false);
const fullscreen = ref(false);
const orientationHint = ref(false);
const systemMessage = ref('');
const gameName = computed(() => app.game === 'totk' ? '王国之泪' : '旷野之息');
const isMap = computed(() => route.name === 'map');
let saveTimer: ReturnType<typeof setTimeout> | undefined;

function persistedState(): PersistedState {
  return { ...app.persistedFields(), discovered: progress.discovered };
}
function scheduleSave(): void {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const warning = saveState(persistedState());
    if (warning) app.storageWarning = warning;
  }, 180);
}
function setGame(game: GameId): void {
  if (app.game === game) return;
  app.setGame(game);
  systemMessage.value = `已切换到《${game === 'totk' ? '王国之泪' : '旷野之息'}》；地图、人物、图鉴和进度使用独立档案。`;
  setTimeout(() => { systemMessage.value = ''; }, 4000);
}
async function locateMarker(marker: MapMarker): Promise<void> {
  app.setGame(marker.game);
  await router.push({ name: 'map', query: { marker: marker.id } });
  await nextTick();
  await mapPage.value?.locateMarker(marker);
}
async function openCompendium(entry: CompendiumEntry): Promise<void> {
  app.setGame(entry.game);
  await router.push({ name: 'compendium', query: { entry: entry.id } });
}
async function openCharacter(character: Character): Promise<void> {
  app.setGame(character.game);
  await router.push({ name: 'characters', query: { character: character.id } });
}
async function toggleFullscreen(): Promise<void> {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
    else systemMessage.value = '当前浏览器不支持 Fullscreen API，可使用浏览器自身全屏功能。';
  } catch {
    systemMessage.value = '浏览器未允许全屏；请使用浏览器菜单或横屏浏览。';
  }
}
async function landscapeFullscreen(): Promise<void> {
  if (!document.fullscreenElement) await toggleFullscreen();
  const orientation = screen.orientation as ScreenOrientation & { lock?: (type: 'landscape') => Promise<void> };
  if (orientation.lock) {
    try { await orientation.lock('landscape'); }
    catch { orientationHint.value = true; }
  } else orientationHint.value = true;
}
function onFullscreenChange(): void {
  fullscreen.value = Boolean(document.fullscreenElement);
  if (!fullscreen.value) orientationHint.value = false;
}
function onGlobalKey(event: KeyboardEvent): void {
  const target = event.target as HTMLElement | null;
  if (target?.matches('input, textarea, select, [contenteditable="true"]')) return;
  if (event.key === '?' && !isMap.value) helpOpen.value = true;
  if (event.key === '/' && !searchOpen.value) {
    event.preventDefault();
    searchOpen.value = true;
  }
  if (event.key.toLowerCase() === 'm' && !isMap.value && !helpOpen.value && !manageOpen.value && !searchOpen.value) void router.push({ name: 'map' });
}
watch(() => ({ ...app.persistedFields(), discovered: progress.discovered }), scheduleSave, { deep: true });
watch(() => app.reducedMotion, (reduced) => document.documentElement.classList.toggle('reduced-motion', reduced), { immediate: true });
watch(() => app.game, (game) => { void data.ensureGame(game).catch(() => undefined); });
onMounted(() => {
  document.addEventListener('fullscreenchange', onFullscreenChange);
  window.addEventListener('keydown', onGlobalKey);
  void data.ensureGame(app.game).catch(() => undefined);
});
onBeforeUnmount(() => {
  clearTimeout(saveTimer);
  document.removeEventListener('fullscreenchange', onFullscreenChange);
  window.removeEventListener('keydown', onGlobalKey);
});
</script>

<template>
  <div class="purah-shell" :class="{ 'is-map': isMap, 'is-fullscreen': fullscreen, 'landscape-requested': orientationHint }">
    <div class="device-texture" aria-hidden="true" />
    <header class="topbar">
      <RouterLink class="brand" to="/" aria-label="海拉鲁调查终端首页"><img :src="staticUrl('/assets/ui/eye.svg')" alt=""><span><strong>海拉鲁调查终端</strong><small>PURAH PAD · FIELD ARCHIVE</small></span></RouterLink>
      <nav class="desktop-nav" aria-label="主导航"><RouterLink to="/">地图</RouterLink><RouterLink to="/characters">人物</RouterLink><RouterLink to="/compendium">海拉鲁图鉴</RouterLink></nav>
      <div class="topbar-actions">
        <div class="game-switch" aria-label="切换游戏"><button type="button" :class="{ active: app.game === 'totk' }" :aria-pressed="app.game === 'totk'" @click="setGame('totk')">王国之泪</button><button type="button" :class="{ active: app.game === 'botw' }" :aria-pressed="app.game === 'botw'" @click="setGame('botw')">旷野之息</button></div>
        <button class="top-icon search-trigger" type="button" aria-label="全局搜索" title="全局搜索（/）" @click="searchOpen = true">⌕<span>搜索</span></button>
        <button class="top-icon optional-action" type="button" aria-label="设置与进度备份" title="设置与进度备份" @click="manageOpen = true">⚙</button>
        <button class="top-icon optional-action" type="button" aria-label="横屏全屏" title="横屏全屏" @click="landscapeFullscreen">▱</button>
        <button class="top-icon" type="button" :aria-label="fullscreen ? '退出全屏' : '进入全屏'" :title="fullscreen ? '退出全屏' : '进入全屏（F）'" @click="toggleFullscreen">{{ fullscreen ? '⤡' : '⛶' }}</button>
      </div>
    </header>

    <div class="game-context"><span class="status-pulse" /><strong>{{ gameName }}</strong><small>{{ app.game === 'totk' ? '天地人三层调查档案' : '地面调查档案 · DLC 可筛选' }}</small></div>
    <main class="shell-content"><RouterView v-slot="{ Component }"><component :is="Component" ref="mapPage" @fullscreen="toggleFullscreen" @help="helpOpen = true" @manage="manageOpen = true" /></RouterView></main>
    <footer v-if="!isMap" class="site-footer"><span>非官方、非商业粉丝作品 · 与任天堂无隶属关系</span><RouterLink to="/sources">完整素材来源、许可与数据边界 ↗</RouterLink></footer>
    <nav class="mobile-nav" aria-label="移动端主导航"><RouterLink to="/"><span>▧</span>地图</RouterLink><RouterLink to="/characters"><span>♙</span>人物</RouterLink><RouterLink to="/compendium"><span>▤</span>图鉴</RouterLink><button type="button" @click="searchOpen = true"><span>⌕</span>搜索</button><button type="button" @click="manageOpen = true"><span>⚙</span>设置</button></nav>

    <GlobalSearch v-if="searchOpen" @close="searchOpen = false" @marker="locateMarker" @compendium="openCompendium" @character="openCharacter" />
    <ProgressManager v-if="manageOpen" @close="manageOpen = false" />
    <HelpDialog v-if="helpOpen" @close="helpOpen = false" />
    <div v-if="app.storageWarning && !manageOpen" class="global-notice warning" role="alert">{{ app.storageWarning }}<button type="button" @click="manageOpen = true">管理备份</button></div>
    <div v-else-if="systemMessage" class="global-notice" role="status">{{ systemMessage }}<button type="button" aria-label="关闭提示" @click="systemMessage = ''">×</button></div>
    <div v-if="orientationHint" class="orientation-guide" role="status"><span class="rotate-device">▱</span><strong>请旋转设备至横屏</strong><p>当前浏览器不允许网页锁定系统方向。旋转后仍可使用全部地图功能。</p><div><button class="pad-button primary" type="button" @click="orientationHint = false">继续当前布局</button><button class="pad-button" type="button" @click="landscapeFullscreen">再次尝试</button></div></div>
  </div>
</template>
