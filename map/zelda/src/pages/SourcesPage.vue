<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useDataStore } from '../stores/data';

const data = useDataStore();
const loading = ref(true);
const error = ref('');
async function load(): Promise<void> {
  loading.value = true;
  error.value = '';
  try { await data.ensureSources(); }
  catch (reason) { error.value = reason instanceof Error ? reason.message : '来源清单加载失败'; }
  finally { loading.value = false; }
}
onMounted(load);
</script>

<template>
  <section class="library-page sources-page">
    <header class="library-hero"><div><span class="eyebrow">SOURCE LEDGER</span><h1>素材来源与署名</h1><p>每项实际素材记录作者、原始页面、许可、本地文件和转换方式。代码许可不替代游戏图像与文本的权利说明。</p></div></header>
    <aside class="fan-work-notice"><strong>非官方、非商业粉丝作品</strong><p>本站与 Nintendo、任天堂或其他权利方无隶属关系，也未获其背书。《塞尔达传说》相关名称、游戏图像与原文归各自权利方。本站不抓取商业互动地图的受限数据或瓦片。</p></aside>
    <p v-if="loading" class="empty-state">正在读取来源台账…</p>
    <div v-else-if="error" class="error-state"><p>{{ error }}</p><button class="pad-button" type="button" @click="load">重试</button></div>
    <div v-else class="source-list">
      <article v-for="(source, index) in data.sources" :key="source.id" class="source-card">
        <div class="source-index">{{ String(index + 1).padStart(2, '0') }}</div>
        <div class="source-body"><span class="eyebrow">{{ source.author }}</span><h2>{{ source.title }}</h2><a :href="source.url" target="_blank" rel="noopener noreferrer">{{ source.url }} ↗</a><p>{{ source.usage }}</p><dl><div><dt>许可与权利</dt><dd>{{ source.license }}</dd></div><div><dt>本地文件</dt><dd><code>{{ source.localFiles }}</code></dd></div><div><dt>修改与转换</dt><dd>{{ source.modification }}</dd></div><div><dt>获取／整理日期</dt><dd>{{ new Date(source.retrievedAt).toLocaleString('zh-CN') }}</dd></div></dl></div>
      </article>
    </div>
    <section class="source-limitations"><h2>当前数据边界</h2><ul><li>两作任务名称清单已收录，但接受地点尚未逐条核验；无坐标任务只在清单中显示。</li><li>中文对照优先使用两作游戏 CNzh 文本，经社区转储并按 ID／英文匹配；不是任天堂官方发布。少量社区字段自行翻译，详情中逐字段标识并保留英文。</li><li>高倍真实瓦片按区域本地化；缺失区域保留低清真实预览，继续放大不会增加原生道路细节。</li><li>《旷野之息》只有地面层，无龙之泪系统；扩展内容（DLC）仅按普通模式统计，不混入大师模式编号。三层图标参照游戏截图重绘，并非官方提取纹理。</li></ul></section>
  </section>
</template>
