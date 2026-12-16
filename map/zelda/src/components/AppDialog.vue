<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue';

const props = defineProps<{ title: string; eyebrow?: string; wide?: boolean }>();
const emit = defineEmits<{ close: [] }>();
const panel = ref<HTMLElement>();
const previousFocus = ref<HTMLElement | null>();

function trapFocus(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    event.stopPropagation();
    emit('close');
    return;
  }
  if (event.key !== 'Tab' || !panel.value) return;
  const focusable = [...panel.value.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((element) => !element.hasAttribute('disabled'));
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

onMounted(async () => {
  previousFocus.value = document.activeElement as HTMLElement | null;
  document.body.classList.add('dialog-open');
  await nextTick();
  panel.value?.querySelector<HTMLElement>('input, button, select')?.focus();
});
onBeforeUnmount(() => {
  document.body.classList.remove('dialog-open');
  previousFocus.value?.focus();
});
</script>

<template>
  <Teleport to="body">
    <div class="dialog-backdrop" @mousedown.self="emit('close')" @keydown="trapFocus">
      <section ref="panel" class="app-dialog" :class="{ wide: props.wide }" role="dialog" aria-modal="true" :aria-label="props.title">
        <header class="panel-heading">
          <div><span v-if="props.eyebrow" class="eyebrow">{{ props.eyebrow }}</span><h2>{{ props.title }}</h2></div>
          <button class="icon-button" type="button" aria-label="关闭对话框" @click="emit('close')">×</button>
        </header>
        <div class="dialog-content"><slot /></div>
      </section>
    </div>
  </Teleport>
</template>
