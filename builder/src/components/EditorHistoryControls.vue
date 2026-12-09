<script setup lang="ts">
import ToolbarIcon from '@/components/ToolbarIcon.vue'
defineProps<{ canUndo: boolean; canRedo: boolean; inspectorEnabled: boolean }>()
const emit = defineEmits<{ undo: []; redo: []; toggleInspector: [] }>()
</script>

<template>
  <div class="toolbar-cluster toolbar-history">
    <button type="button" aria-label="Undo" :disabled="!canUndo" @click="emit('undo')"><ToolbarIcon name="undo" /><span>Undo</span></button>
    <button type="button" aria-label="Redo" :disabled="!canRedo" @click="emit('redo')"><ToolbarIcon name="redo" /><span>Redo</span></button>
    <button type="button" aria-label="Inspector" data-tour="inspector" :aria-pressed="inspectorEnabled" :title="inspectorEnabled ? 'Inspector is on. Select an element in the preview to edit it.' : 'Inspector is off. Turn it on to select and edit preview elements.'" :style="inspectorEnabled ? { backgroundColor: 'var(--color-builder-accent)', color: 'var(--color-builder-surface)', borderColor: 'var(--color-builder-accent)' } : undefined" @click="emit('toggleInspector')">
      <ToolbarIcon name="inspector" /><span>Inspector</span><span v-if="inspectorEnabled" class="rounded-sm border border-current px-1 text-xs font-semibold" aria-hidden="true">On</span>
    </button>
  </div>
</template>
