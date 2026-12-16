<script setup lang="ts">
import { computed } from 'vue';
import type { LocalizationEvidence } from '../types/data';

const props = defineProps<{ evidence?: LocalizationEvidence }>();
const labels: Record<string, string> = { name: '名称', description: '说明', subtitle: '副标题', puzzleType: '解谜类型', regionZh: '区域', commonLocations: '常见地点', drops: '掉落物', relatedQuests: '关联任务' };
const fields = computed(() => Object.entries(props.evidence ?? {}).map(([key, value]) => {
  const entries = Array.isArray(value) ? value : [value];
  const kinds = new Set(entries.map((entry) => entry.kind));
  return {
    key, label: labels[key] ?? key,
    text: [kinds.has('game-text') && '游戏中文文本（社区转储）', kinds.has('project-translation') && '自行翻译／补充（非官方，待复核）', kinds.has('project') && '项目编辑文字'].filter(Boolean).join('；'),
    detail: entries.map((entry) => [entry.textId, entry.qualifier].filter(Boolean).join(' · ')).filter(Boolean).join('；'),
  };
}).filter((field) => field.text));
</script>

<template>
  <details v-if="fields.length" class="translation-note">
    <summary>中文对照来源 · {{ fields.some((field) => field.text.includes('自行翻译')) ? '含自行翻译／补充，待复核' : '游戏文本与项目编辑' }}</summary>
    <dl><div v-for="field in fields" :key="field.key"><dt>{{ field.label }}</dt><dd>{{ field.text }}<small v-if="field.detail">{{ field.detail }}</small></dd></div></dl>
    <RouterLink to="/sources">文本来源、版本与权利说明 ↗</RouterLink>
  </details>
</template>
