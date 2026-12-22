<script setup lang="ts">
import { toRef, type Ref } from 'vue'
import type { ChartAppearanceControl } from '@/models/chart-appearance-control.model'
import type { ThemeMode } from '@/models/foundations.model'
import { chartControlApplies } from '@/registry/chart-appearance-catalog'
import { useChartAppearanceField } from '@/composables/use-chart-appearance-field'
import ColorField from '@/components/ColorField.vue'
import ThemeValueLock from '@/components/ThemeValueLock.vue'

const props: { control: ChartAppearanceControl; activeMode: ThemeMode; chartType: string | null } = defineProps<{ control: ChartAppearanceControl; activeMode: ThemeMode; chartType: string | null }>()
const mode: Ref<ThemeMode> = toRef(props, 'activeMode')
const field: ReturnType<typeof useChartAppearanceField> = useChartAppearanceField(props.control, mode)
const { value, identity, locked, explicit, error, resetKey }: ReturnType<typeof useChartAppearanceField> = field
const id: string = `chart-appearance-${props.control.targetId}-${props.control.id}`
</script>

<template>
  <div class="grid min-w-0 gap-1">
    <div class="flex min-w-0 items-start gap-2">
      <ThemeValueLock path="" :identity="identity" :mode="activeMode" :label="control.label" />
      <fieldset v-if="control.type === 'color'" class="min-w-0 flex-1" :disabled="locked"><ColorField :id="id" :label="control.label" :value="value" :effective-value="value" profile="foundation" compact-trigger :context-key="`${id}:${activeMode}`" :reset-key="resetKey" :status-id="`${id}-status`" :error="error" external-error @input="field.setValue" /></fieldset>
      <label v-else class="grid min-w-0 flex-1 gap-1" :for="id">{{ control.label }}
        <select v-if="control.keywords" :id="id" :value="value" :disabled="locked || !chartControlApplies(control, chartType)" :aria-describedby="`${id}-status`" @change="field.setValue"><option v-for="keyword in control.keywords" :key="keyword" :value="keyword">{{ keyword }}</option></select>
        <input v-else :id="id" type="number" step="any" :min="control.min" :max="control.max" :value="value" :disabled="locked || !chartControlApplies(control, chartType)" :aria-invalid="Boolean(error)" :aria-describedby="`${id}-status`" @input="field.setValue">
      </label>
    </div>
    <p :id="`${id}-status`" class="text-sm" role="status">{{ error || (!chartControlApplies(control, chartType) ? `Applies to ${control.chartTypes?.join(', ')} charts; ${chartType ?? 'no chart detected'} in preview.` : explicit ? `Explicit ${activeMode} value` : 'Inherit · native default or light value') }}</p>
    <button type="button" class="justify-self-start" :aria-label="`Reset ${control.label}`" :disabled="locked" @click="field.reset">Reset to inherit</button>
  </div>
</template>
