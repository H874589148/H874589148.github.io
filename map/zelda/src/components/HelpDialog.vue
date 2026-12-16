<script setup lang="ts">
import AppDialog from './AppDialog.vue';
const emit = defineEmits<{ close: [] }>();
</script>

<template>
  <AppDialog title="调查终端操作说明" eyebrow="FIELD MANUAL" wide @close="emit('close')">
    <div class="help-grid">
      <section><h3>鼠标与键盘</h3><dl class="key-list"><div><dt>拖动</dt><dd>平移真实地图</dd></div><div><dt>滚轮</dt><dd>以指针为中心缩放</dd></div><div><dt>单击空白／地名</dt><dd>向该位置放大一级</dd></div><div><dt><kbd>WASD</kbd>／方向键</dt><dd>平移</dd></div><div><dt><kbd>+</kbd> <kbd>−</kbd></dt><dd>缩放</dd></div><div><dt><kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd></dt><dd>空中／地面／地底</dd></div><div><dt><kbd>M</kbd></dt><dd>返回地图</dd></div><div><dt><kbd>F</kbd></dt><dd>切换网页全屏</dd></div><div><dt><kbd>?</kbd> <kbd>Esc</kbd></dt><dd>帮助／关闭面板</dd></div></dl></section>
      <section><h3>触屏</h3><ul><li>单指拖动平移，双指捏合缩放。</li><li>轻点空白区域放大；轻点呀哈哈直接切换发现状态。</li><li>筛选抽屉可向下拖拽关闭，触控目标按 44px 设计。</li><li>“横屏全屏”由用户点击触发；浏览器不允许网页自动全屏。</li></ul></section>
      <section><h3>点位与统计</h3><ul><li>鸟望台、洞窟、装置制造机、研究所、村庄／驿站、商店和深穴可在设施位置中分别显隐，默认关闭。</li><li>呀哈哈未发现显示原图标；已发现降饱和并带对勾。</li><li>搬运呀哈哈按一个地点、两颗果实统计。</li><li>视野统计读取当前层全部数据，不受图标聚合或筛选隐藏影响。</li><li>任务名称完整可检索；坐标待核验的任务只显示在清单中，不伪造位置。</li></ul></section>
      <section><h3>清晰度与兼容</h3><ul><li>超出底图原生细节后只会放大像素与标记，不会生成更多道路。</li><li>未本地化的高倍瓦片区域保留真实低清预览，并显示提示。</li><li>iOS Safari 等不支持方向锁定的浏览器会显示旋转引导；网页不能强制旋转系统屏幕。</li><li>资源加载失败会显示错误与重试按钮，不以空白页代替。</li></ul></section>
    </div>
  </AppDialog>
</template>
