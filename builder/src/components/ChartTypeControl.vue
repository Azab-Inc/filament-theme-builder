<script setup lang="ts">
import { computed, ref, watch, type ComputedRef, type Ref } from 'vue'
import type { ChartInventoryEntry, ChartRendererType } from '@/models/chart-theme.model'
import { CHART_RENDERER_TYPES } from '@/utils/chart-theme-constants'
import { chartTypeCompatibleInventory } from '@/utils/chart-projection'
import { useThemeStore } from '@/stores/theme'

const props: { readonly chart: ChartInventoryEntry } = defineProps<{ chart: ChartInventoryEntry }>()
const store: ReturnType<typeof useThemeStore> = useThemeStore()
const configured: ComputedRef<ChartRendererType | undefined> = computed((): ChartRendererType | undefined => store.resolveChartType(props.chart.key))
const selected: ComputedRef<string> = computed((): string => configured.value ?? '')
const warning: Ref<string> = ref('')
watch((): ChartRendererType => props.chart.type, (): void => { warning.value = '' })
watch((): string => props.chart.key, (): void => { warning.value = '' })

function change(event: Event): void {
  const select: EventTarget | null = event.target
  if (!(select instanceof HTMLSelectElement)) return
  const value: string = select.value
  warning.value = ''
  if (value === '') { store.resetChartType(props.chart.key); select.value = ''; return }
  if (!(CHART_RENDERER_TYPES as readonly string[]).includes(value)) return
  const type: ChartRendererType = value as ChartRendererType
  if (!chartTypeCompatibleInventory(type, props.chart)) {
    warning.value = `Chart type ${type} is incompatible with the current ${props.chart.key} datasets; not applied.`
    select.value = configured.value ?? ''
    return
  }
  store.setChartType(props.chart.key, type)
  select.value = store.resolveChartType(props.chart.key) ?? ''
}
</script>

<template>
  <fieldset class="grid min-w-0 gap-1">
    <legend>Variant</legend>
    <label class="grid gap-1" :for="`chart-type-${chart.key}`">Chart type for {{ chart.key }}
      <select :id="`chart-type-${chart.key}`" :value="selected" :data-chart-native-type="chart.nativeType" @change="change">
        <option value="">Inherit native type ({{ chart.nativeType }})</option>
        <option v-for="type in CHART_RENDERER_TYPES" :key="type" :value="type">{{ type }}</option>
      </select>
    </label>
    <p v-if="warning" role="alert" data-chart-type-warning>{{ warning }}</p>
    <p role="status">Native widget type: {{ chart.nativeType }} · current preview type: {{ chart.type }}</p>
  </fieldset>
</template>
