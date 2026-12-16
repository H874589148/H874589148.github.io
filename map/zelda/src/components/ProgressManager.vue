<script setup lang="ts">
import { computed, ref } from 'vue';
import AppDialog from './AppDialog.vue';
import { useAppStore } from '../stores/app';
import { useProgressStore } from '../stores/progress';
import { exportState, importState } from '../services/storage';
import type { GameId, PersistedState } from '../types/data';

const emit = defineEmits<{ close: [] }>();
const app = useAppStore();
const progress = useProgressStore();
const fileInput = ref<HTMLInputElement>();
const message = ref('');
const error = ref('');
const counts = computed(() => ({
  totk: progress.discovered.totk.length,
  botw: progress.discovered.botw.length,
}));

function state(): PersistedState {
  return { ...app.persistedFields(), discovered: progress.discovered };
}
function download(): void {
  const blob = new Blob([exportState(state())], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `zelda-pad-backup-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  message.value = '备份文件已生成；两作设置与进度均包含在内。';
  error.value = '';
}
async function importBackup(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  try {
    if (file.size > 2_000_000) throw new Error('备份文件过大，请选择本站导出的 JSON 文件。');
    const imported = importState(await file.text());
    app.applyState(imported);
    progress.replaceAll(imported.discovered);
    message.value = '备份已导入，地图视图、筛选和两作进度已恢复。';
    error.value = '';
  } catch (reason) {
    error.value = `导入失败：${reason instanceof Error ? reason.message : '文件格式无效'}。现有进度未被修改。`;
    message.value = '';
  } finally {
    input.value = '';
  }
}
function reset(game: GameId): void {
  const name = game === 'totk' ? '王国之泪' : '旷野之息';
  if (!window.confirm(`确定重置《${name}》的全部发现与任务完成状态吗？此操作不会影响另一作。`)) return;
  progress.resetGame(game);
  message.value = `《${name}》进度已重置，另一作未受影响。`;
}
</script>

<template>
  <AppDialog title="设置与进度备份" eyebrow="LOCAL ARCHIVE" @close="emit('close')">
    <div class="settings-stack">
      <section class="settings-section">
        <h3>显示与阅读</h3>
        <label class="plain-toggle"><span><strong>隐藏人物与任务剧透</strong><small>剧情详情默认折叠，可随时展开</small></span><input v-model="app.spoilersHidden" type="checkbox"></label>
        <label class="plain-toggle"><span><strong>减少动态效果</strong><small>关闭非必要动画与平滑移动</small></span><input v-model="app.reducedMotion" type="checkbox"></label>
      </section>
      <section class="settings-section">
        <h3>本地进度</h3>
        <div class="backup-counts"><span>王国之泪 <b>{{ counts.totk }}</b> 条记录</span><span>旷野之息 <b>{{ counts.botw }}</b> 条记录</span></div>
        <p>数据仅保存在此浏览器的 localStorage 中，无账号、无云同步。清理网站数据前请导出备份。</p>
        <div class="detail-actions"><button class="pad-button primary" type="button" @click="download">导出 JSON 备份</button><button class="pad-button" type="button" @click="fileInput?.click()">导入备份</button></div>
        <input ref="fileInput" class="visually-hidden" type="file" accept="application/json,.json" @change="importBackup">
      </section>
      <section class="settings-section danger-zone">
        <h3>分游戏重置</h3>
        <div class="detail-actions"><button class="pad-button danger" type="button" @click="reset('totk')">重置王国之泪</button><button class="pad-button danger" type="button" @click="reset('botw')">重置旷野之息</button></div>
      </section>
      <p v-if="message" class="success-state" role="status">{{ message }}</p>
      <p v-if="error" class="error-state" role="alert">{{ error }}</p>
      <p v-if="app.storageWarning" class="error-state" role="alert">{{ app.storageWarning }}</p>
    </div>
  </AppDialog>
</template>
