<script setup lang="ts">
import { computed, ref } from 'vue';
import { useAppStore } from '../../stores/app';
import { useDataStore } from '../../stores/data';
import type { DiscoveryFilter, MarkerCategory } from '../../types/data';
import { staticUrl } from '../../services/static-url';

const emit = defineEmits<{ close: []; quests: []; manage: [] }>();
const app = useAppStore();
const data = useDataStore();
const expanded = ref({ major: false, minor: false });
const dragStart = ref<number | null>(null);
const dragOffset = ref(0);
const unmappedQuests = computed(() => data.datasets[app.game]?.markers.filter((marker) => {
  return ['mainQuest', 'sideAdventure', 'sideQuest', 'shrineQuest'].includes(marker.category) && marker.x === null;
}).length ?? 0);
const majorChecked = computed(() => app.currentFilters.mainQuest && (app.game === 'botw' || app.currentFilters.sideAdventure));
const minorChecked = computed(() => app.currentFilters.sideQuest && app.currentFilters.shrineQuest);
const locationFilters: Array<{ category: MarkerCategory; name: string; botwName?: string; icon: string; detail: string; botwDetail?: string; totkOnly?: boolean }> = [
  { category: 'skyviewTower', name: '鸟望台', botwName: '希卡塔', icon: 'tower.svg', detail: '15 座 · 开图设施', botwDetail: '15 座 · 开图设施' },
  { category: 'cave', name: '洞窟', icon: 'cave.png', detail: '197 个入口 · 不含水井', totkOnly: true },
  { category: 'dispenser', name: '左纳乌装置制造机', icon: 'dispenser.svg', detail: '30 台 · 空中 25／地面 5', totkOnly: true },
  { category: 'techLab', name: '古代研究所', icon: 'mapicon_labo.svg', detail: '哈特诺与阿卡莱', botwDetail: '2 座古代研究所' },
  { category: 'village', name: '村庄与驿站', icon: 'mapicon_village.svg', detail: '10 村庄 · 16 驿站', botwDetail: '9 村庄 · 15 驿站' },
  { category: 'shop', name: '商店', icon: 'mapicon_shop_yorozu.svg', detail: '46 处商店与服务设施', botwDetail: '37 处商店与旅馆' },
  { category: 'chasm', name: '深穴', icon: 'chasm.png', detail: '36 处地底入口', totkOnly: true },
];

function setFilter(category: MarkerCategory, event: Event): void {
  app.setFilter(category, (event.target as HTMLInputElement).checked);
}
function setDiscovery(value: DiscoveryFilter): void {
  app.setDiscoveryFilter(value);
}
function dragBegin(event: PointerEvent): void {
  dragStart.value = event.clientY;
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
}
function dragMove(event: PointerEvent): void {
  if (dragStart.value === null) return;
  dragOffset.value = Math.max(0, event.clientY - dragStart.value);
}
function dragEnd(): void {
  if (dragOffset.value > 100) emit('close');
  dragStart.value = null;
  dragOffset.value = 0;
}
</script>

<template>
  <aside class="filter-panel" :style="{ '--drawer-offset': `${dragOffset}px` }" aria-label="地图筛选">
    <div class="drawer-handle" @pointerdown="dragBegin" @pointermove="dragMove" @pointerup="dragEnd" @pointercancel="dragEnd"><span /></div>
    <header class="panel-heading">
      <div><span class="eyebrow">MAP SENSOR</span><h2>地图筛选</h2></div>
      <button class="icon-button" type="button" aria-label="关闭筛选" @click="emit('close')">×</button>
    </header>

    <div class="filter-scroll">
      <section class="filter-section">
        <h3>调查标记</h3>
        <label class="filter-row"><span class="filter-icon shrine-icon">神</span><span><strong>全部神庙</strong><small>{{ app.game === 'totk' ? '152 座 · 空中与地面' : '120 本体＋16 DLC' }}</small></span><input type="checkbox" :checked="app.currentFilters.shrine" @change="setFilter('shrine', $event)"><i /></label>
        <label class="filter-row"><span class="filter-icon korok-icon">呀</span><span><strong>克洛格果实</strong><small>{{ app.game === 'totk' ? '900 地点 · 1000 果实' : '900 地点 · 900 果实' }}</small></span><input type="checkbox" :checked="app.currentFilters.korok" @change="setFilter('korok', $event)"><i /></label>

        <div class="filter-group">
          <div class="filter-row filter-row-group"><span class="filter-icon quest-icon">主</span><span><strong>主要任务</strong><small>主剧情{{ app.game === 'totk' ? '与情节挑战' : '' }}</small></span><button type="button" class="expand-button" :aria-expanded="expanded.major" aria-label="展开主要任务分类" @click="expanded.major = !expanded.major">⌄</button><input type="checkbox" :checked="majorChecked" @change="app.setMajorQuests(($event.target as HTMLInputElement).checked)"><i /></div>
          <div v-if="expanded.major" class="subfilters">
            <label><span>主剧情挑战</span><input type="checkbox" :checked="app.currentFilters.mainQuest" @change="setFilter('mainQuest', $event)"></label>
            <label v-if="app.game === 'totk'"><span>情节挑战</span><input type="checkbox" :checked="app.currentFilters.sideAdventure" @change="setFilter('sideAdventure', $event)"></label>
          </div>
        </div>

        <div class="filter-group">
          <div class="filter-row filter-row-group"><span class="filter-icon mini-icon">迷</span><span><strong>迷你任务</strong><small>支线与神庙挑战</small></span><button type="button" class="expand-button" :aria-expanded="expanded.minor" aria-label="展开迷你任务分类" @click="expanded.minor = !expanded.minor">⌄</button><input type="checkbox" :checked="minorChecked" @change="app.setMinorQuests(($event.target as HTMLInputElement).checked)"><i /></div>
          <div v-if="expanded.minor" class="subfilters">
            <label><span>{{ app.game === 'totk' ? '迷你挑战' : '支线任务' }}</span><input type="checkbox" :checked="app.currentFilters.sideQuest" @change="setFilter('sideQuest', $event)"></label>
            <label><span>神庙挑战</span><input type="checkbox" :checked="app.currentFilters.shrineQuest" @change="setFilter('shrineQuest', $event)"></label>
          </div>
        </div>

        <label class="filter-row" :class="{ disabled: app.game === 'botw' }"><span class="filter-icon tear-icon">泪</span><span><strong>龙之泪</strong><small>{{ app.game === 'totk' ? '12 处记忆位置' : '本作无此收集系统' }}</small></span><input type="checkbox" :checked="app.currentFilters.dragonTear" :disabled="app.game === 'botw'" @change="setFilter('dragonTear', $event)"><i /></label>
      </section>

      <section class="filter-section">
        <h3>设施位置</h3>
        <label v-for="item in locationFilters" :key="item.category" class="filter-row" :class="{ disabled: item.totkOnly && app.game === 'botw' }">
          <span class="filter-icon location-filter-icon"><img :src="staticUrl(`/assets/icons/${item.icon}`)" alt="" width="24" height="24"></span>
          <span><strong>{{ app.game === 'botw' && item.botwName ? item.botwName : item.name }}</strong><small>{{ item.totkOnly && app.game === 'botw' ? '本作无此设施' : app.game === 'botw' && item.botwDetail ? item.botwDetail : item.detail }}</small></span>
          <input type="checkbox" :aria-label="`显示${app.game === 'botw' && item.botwName ? item.botwName : item.name}`" :checked="app.currentFilters[item.category]" :disabled="item.totkOnly && app.game === 'botw'" @change="setFilter(item.category, $event)"><i />
        </label>
      </section>

      <section v-if="app.game === 'botw'" class="filter-section dlc-section">
        <label class="filter-row"><span class="filter-icon">EX</span><span><strong>包含 DLC 内容</strong><small>神庙、任务与图鉴使用独立标识</small></span><input type="checkbox" :checked="app.dlc.botw" @change="app.setDlc(($event.target as HTMLInputElement).checked)"><i /></label>
      </section>

      <section class="filter-section">
        <h3>发现状态</h3>
        <div class="segmented" aria-label="发现状态筛选">
          <button v-for="option in ([['all', '全部'], ['undiscovered', '未发现'], ['discovered', '已发现']] as const)" :key="option[0]" type="button" :class="{ active: app.discoveryFilter === option[0] }" @click="setDiscovery(option[0])">{{ option[1] }}</button>
        </div>
        <label class="plain-toggle"><span>隐藏全部地图标记</span><input type="checkbox" :checked="app.allMarkersHidden" @change="app.allMarkersHidden = ($event.target as HTMLInputElement).checked"></label>
      </section>

      <button class="quest-list-button" type="button" @click="emit('quests')"><span>任务清单与进度</span><small>{{ unmappedQuests }} 条坐标待核验</small><b>›</b></button>
      <button class="quest-list-button" type="button" @click="emit('manage')"><span>备份、导入与重置</span><small>两作进度独立保存</small><b>›</b></button>
    </div>
  </aside>
</template>
