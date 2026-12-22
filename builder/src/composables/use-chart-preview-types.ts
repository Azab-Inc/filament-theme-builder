import { computed, onMounted, onScopeDispose, ref, type Ref, type ComputedRef } from 'vue'
import { NATIVE_CHART_TYPES } from '@/registry/chart-appearance-catalog'

export function useChartPreviewTypes(frame: Ref<HTMLIFrameElement | undefined>): { types: Ref<readonly string[]>; selected: Ref<string>; active: ComputedRef<string | null> } {
  const types: Ref<readonly string[]> = ref([])
  const selected: Ref<string> = ref('line')
  const active: ComputedRef<string | null> = computed((): string | null => types.value.includes(selected.value) ? selected.value : types.value[0] ?? null)
  let timer: ReturnType<typeof setInterval> | undefined
  function read(): void {
    // Read only the current preview, never Stock. Cross-origin previews fail
    // closed rather than guessing that an unavailable renderer is a line chart.
    try {
      const nativeTypes: string[] = [...(frame.value?.contentDocument?.querySelectorAll('.fi-wi-chart [data-chart-type]') ?? [])]
        .map((element: Element): string => element.getAttribute('data-chart-type') ?? '')
        .filter((type: string): boolean => NATIVE_CHART_TYPES.includes(type))
      types.value = [...new Set(nativeTypes)]
    } catch { types.value = [] }
  }
  onMounted((): void => { read(); timer = setInterval(read, 500) })
  onScopeDispose((): void => { if (timer !== undefined) clearInterval(timer) })
  return { types, selected, active }
}
