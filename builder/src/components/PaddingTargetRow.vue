<script setup lang="ts">
import { ref, toRef } from 'vue'
import type { PaddingEdge, RegistryPaddingTarget } from '@/models/padding-registry.model'
import type { PaddingContext, PaddingMutation, PaddingReadResult, PaddingReadRequest } from '@/models/padding.model'
import type { PaddingRecord } from '@/models/padding.model'
import { usePaddingEditor } from '@/composables/use-padding-editor'
import PaddingEdgeEditor from './PaddingEdgeEditor.vue'
import ThemeValueLock from './ThemeValueLock.vue'
import { paddingLockIdentity } from '@/utils/theme-lock-adapters'

type PaddingUiTarget = Pick<RegistryPaddingTarget, 'id' | 'sectionId' | 'status' | 'targetKind'> & { order?: number; units?: readonly string[] }
const props = defineProps<{ target: PaddingUiTarget; context: PaddingContext; contextKey: string; label: string; read: (request: PaddingReadRequest) => PaddingReadResult; set: (mutation: PaddingMutation & { operation: 'set' }) => void; reset: (mutation: PaddingMutation & { operation: 'reset' }) => void }>()
const linked = ref(true)
const editor = usePaddingEditor(toRef(props, 'target'), toRef(props, 'context'), props.read, props.set, props.reset)
const edges = editor.edges
const sources = editor.sources
const sourceText = (edge: PaddingEdge): string => sources.value[edge] === 'native' ? 'Native fallback' : `Source: ${sources.value[edge]}`
const lockIdentity: (edge: PaddingEdge) => string = (edge: PaddingEdge): string => paddingLockIdentity({ ...props.context, edges: {} } as PaddingRecord, edge)
</script>

<template>
  <article class="editor-control-surface editor-control-row gap-2" :data-padding-target="target.id" :data-padding-context="contextKey">
    <h4 class="editor-control-surface__heading">{{ target.id }} · {{ label }}</h4>
     <div class="grid grid-cols-2 gap-2 text-sm"><span v-for="edge in ['top', 'right', 'bottom', 'left']" :key="edge"><ThemeValueLock path="" :identity="lockIdentity(edge as PaddingEdge)" mode="shared" :label="`${label} ${edge} padding`" /><strong>{{ edge }}</strong>: {{ edges[edge as PaddingEdge] ?? 'Native' }} · {{ sourceText(edge as PaddingEdge) }}</span></div>
    <button type="button" :aria-label="`${linked ? 'Edit separate' : 'Link'} ${label} ${target.id} padding edges`" @click="linked = !linked">{{ linked ? 'Edit separate edges' : 'Link all edges' }}</button>
    <PaddingEdgeEditor :linked="linked" :context-key="contextKey" :context-label="`${target.id} · ${label}`" :edges="edges" @set="editor.setEdges" />
    <button type="button" :aria-label="`Reset ${label} ${target.id} padding`" @click="editor.resetEdges()">Reset to default</button>
  </article>
</template>
