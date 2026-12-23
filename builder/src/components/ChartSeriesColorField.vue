<script setup lang="ts">
import { computed, ref, watch, type ComputedRef, type Ref } from 'vue'
import type { ChartInventorySeries, ChartSeriesColorField, ChartSeriesPalette } from '@/models/chart-theme.model'
import type { ThemeMode } from '@/models/foundations.model'
import { isChartSeriesColorValue } from '@/utils/chart-theme-validation'
import { useThemeStore } from '@/stores/theme'

const FIELD_LABELS: Readonly<Record<ChartSeriesColorField, string>> = {
  background: 'background',
  border: 'border',
  pointBackground: 'point background',
  pointBorder: 'point border',
  hoverBackground: 'hover background',
  hoverBorder: 'hover border',
}

const props: { readonly chartKey: string; readonly series: ChartInventorySeries; readonly field: ChartSeriesColorField; readonly activeMode: ThemeMode } = defineProps<{
  chartKey: string
  series: ChartInventorySeries
  field: ChartSeriesColorField
  activeMode: ThemeMode
}>()
const store: ReturnType<typeof useThemeStore> = useThemeStore()
const value: ComputedRef<string> = computed((): string => store.resolveChartSeriesColor(props.chartKey, props.series.index, props.field, props.activeMode) ?? '')
const labelText: ComputedRef<string> = computed((): string => `Series ${props.series.index} ${FIELD_LABELS[props.field]}`)
const inputId: ComputedRef<string> = computed((): string => `chart-series-${props.chartKey}-${props.series.index}-${props.field}`)
const draft: Ref<string> = ref(value.value)
const error: Ref<string> = ref('')
const explicit: ComputedRef<boolean> = computed((): boolean => {
  const palette: ChartSeriesPalette | undefined = store.theme.charts[props.chartKey]?.series?.[String(props.series.index)]
  return props.activeMode === 'dark' ? palette?.dark?.[props.field] !== undefined : palette?.light?.[props.field] !== undefined
})
const status: ComputedRef<string> = computed((): string => {
  if (error.value) return error.value
  if (explicit.value) return `Explicit ${props.activeMode} value`
  if (props.activeMode === 'dark' && value.value) return 'Inherited from light series value'
  return 'Native dataset color (Filament default)'
})
const nativeColor: ComputedRef<string> = computed((): string => /^#[\da-f]{6}$/i.test(value.value) ? value.value : /^#[\da-f]{6}$/i.test(draft.value) ? draft.value : '#000000')
watch([value, (): ThemeMode => props.activeMode], (): void => { draft.value = value.value; error.value = '' })

function commit(raw: string): void {
  const trimmed: string = raw.trim()
  if (!isChartSeriesColorValue(trimmed)) {
    error.value = 'Enter a hex (#rrggbb) or rgba() color.'
    return
  }
  error.value = ''
  store.setChartSeriesColor({
    chartKey: props.chartKey,
    seriesIndex: props.series.index,
    field: props.field,
    mode: props.activeMode,
    value: trimmed,
    ...(props.series.label ? { label: props.series.label } : {}),
  })
  draft.value = trimmed
}
function onInput(event: Event): void { if (event.target instanceof HTMLInputElement) { draft.value = event.target.value; commit(draft.value) } }
function pick(event: Event): void { if (event.target instanceof HTMLInputElement) { draft.value = event.target.value; commit(draft.value) } }
function reset(): void {
  error.value = ''
  store.resetChartSeriesColor({ chartKey: props.chartKey, seriesIndex: props.series.index, field: props.field, mode: props.activeMode })
  draft.value = value.value
}
</script>

<template>
  <div class="grid min-w-0 gap-1">
    <div class="flex min-w-0 items-center gap-2">
      <label class="grid min-w-0 flex-1 gap-1" :for="inputId">{{ labelText }}
        <input :id="inputId" type="text" autocomplete="off" spellcheck="false" :value="draft" :aria-invalid="Boolean(error) ? 'true' : undefined" :aria-describedby="`${inputId}-status`" @input="onInput">
      </label>
      <input type="color" :value="nativeColor" :aria-label="`${labelText} picker`" @input="pick">
      <button type="button" :aria-label="`Reset ${labelText}`" @click="reset">Reset</button>
    </div>
    <p :id="`${inputId}-status`" class="text-sm" :role="error ? 'alert' : 'status'">{{ status }}</p>
  </div>
</template>
