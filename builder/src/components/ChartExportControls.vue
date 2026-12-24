<script setup lang="ts">
const emit: ReturnType<typeof defineEmits> = defineEmits<{
  copyChartConfig: []
  exportChartConfig: []
  copyChartTrait: []
  exportChartTrait: []
  copyChartModeSync: []
  exportChartModeSync: []
  copyChartGuidance: []
  exportChartGuidance: []
}>()
</script>

<template>
  <div class="toolbar-menu__group" role="group" aria-label="Chart exports">
    <p class="toolbar-menu__group-label">Charts</p>
    <p data-chart-export-guidance class="max-w-xs text-xs">
      Optional generated chart handoffs. Config location: config/filament-theme-builder.php. Without the mode-sync script, series colors use the light palette in both modes.
    </p>
    <button type="button" aria-label="Copy chart PHP config" @click="emit('copyChartConfig')">Copy chart PHP config</button>
    <button type="button" aria-label="Download chart PHP config" @click="emit('exportChartConfig')">Download chart PHP config</button>
    <button type="button" aria-label="Copy chart trait" @click="emit('copyChartTrait')">Copy chart trait</button>
    <button type="button" aria-label="Download chart trait" @click="emit('exportChartTrait')">Download chart trait</button>
    <button type="button" aria-label="Copy chart mode-sync script" @click="emit('copyChartModeSync')">Copy mode-sync script</button>
    <button type="button" aria-label="Download chart mode-sync script" @click="emit('exportChartModeSync')">Download mode-sync script</button>
    <button type="button" aria-label="Copy chart installation guidance" @click="emit('copyChartGuidance')">Copy chart guidance</button>
    <button type="button" aria-label="Download chart installation guidance" @click="emit('exportChartGuidance')">Download chart guidance</button>
  </div>
</template>
