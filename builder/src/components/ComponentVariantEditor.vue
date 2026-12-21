<script setup lang="ts">
import { toRef, type Ref } from 'vue'
import type { ThemeMode } from '@/models/foundations.model'
import type { ComponentVariantEditor } from '@/models/component-variant-editor.model'
import { useComponentVariantEditor } from '@/composables/use-component-variant-editor'
import ColorField from '@/components/ColorField.vue'
import ThemeValueLock from '@/components/ThemeValueLock.vue'
import { semanticLockIdentity } from '@/utils/theme-lock-adapters'

const props: { activeMode: ThemeMode } = defineProps<{ activeMode: ThemeMode }>()
const mode: Ref<ThemeMode> = toRef(props, 'activeMode')
const editor: ComponentVariantEditor = useComponentVariantEditor(mode)
const { targetId, variantId, stateId, controlId, scope, entry, variants, controls, states, value, request, explicit, source, resetKey }: ComponentVariantEditor = editor
</script>

<template>
  <fieldset class="component-variant-editor editor-control-surface grid min-w-0 gap-3">
    <legend>Variant editor</legend>
    <label class="grid gap-1" for="variant-component">Component
      <select id="variant-component" v-model="targetId" aria-label="Variant component">
        <option v-for="candidate in editor.entries" :key="candidate.id" :value="candidate.id">{{ candidate.label }}</option>
      </select>
    </label>
    <label class="grid gap-1" for="component-variant">Variant
      <select id="component-variant" v-model="variantId" aria-label="Component variant">
        <option v-for="variant in variants" :key="variant" :value="variant">{{ variant }}</option>
      </select>
    </label>
    <label class="grid gap-1" for="variant-scope">Edit scope
      <select id="variant-scope" v-model="scope">
        <option value="global">Global</option><option value="component">Component</option>
        <option value="variant">Variant</option><option v-if="states.length" value="state">State</option>
      </select>
    </label>
    <label v-if="scope === 'state'" class="grid gap-1" for="variant-state">State
      <select id="variant-state" v-model="stateId"><option v-for="state in states" :key="state" :value="state">{{ state }}</option></select>
    </label>
    <label class="grid gap-1" for="variant-control">CSS control
      <select id="variant-control" v-model="controlId"><option v-for="control in controls" :key="control.id" :value="control.id">{{ control.id }}</option></select>
    </label>
    <p class="break-words text-sm">CSS appearance · {{ entry.coverageStatus }} coverage. Only verified variants are editable; renderer and runtime controls require later integration.</p>
    <div class="flex items-start gap-2">
      <ThemeValueLock path="" :identity="semanticLockIdentity({ ...request, scope }, activeMode)" :mode="activeMode" label="Selected variant value" />
      <ColorField id="selected-variant-color" class="min-w-0 flex-1" label="Selected variant color" :value="value" :effective-value="value" profile="hex6" compact-trigger :context-key="`${targetId}:${variantId}:${stateId}:${scope}:${controlId}:${activeMode}`" :reset-key="resetKey" status-id="variant-value-source" @input="editor.setValue" />
    </div>
    <p id="variant-value-source" data-testid="variant-value-source" role="status">{{ explicit ? `Explicit ${scope} value` : `Inherit · ${source}` }}</p>
    <button type="button" aria-label="Reset selected variant value" @click="editor.reset">Reset to inherit</button>
  </fieldset>
</template>
