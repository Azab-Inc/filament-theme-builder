import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'
import type { ChartInventoryEntry } from '@/models/chart-theme.model'
import { isPreviewChartsEvent } from '@/utils/chart-inventory-validation'

export function useChartPreviewInventory(iframe: Ref<HTMLIFrameElement | undefined>, previewUrl: string): { charts: Ref<readonly ChartInventoryEntry[]>; clear: () => void } {
  const charts: Ref<readonly ChartInventoryEntry[]> = ref([])
  const targetOrigin: string = new URL(previewUrl, window.location.href).origin
  function handleMessage(event: MessageEvent): void {
    if (event.source !== iframe.value?.contentWindow || event.origin !== targetOrigin) return
    if (!isPreviewChartsEvent(event.data)) return
    charts.value = event.data.charts
  }
  onMounted((): void => { window.addEventListener('message', handleMessage) })
  onBeforeUnmount((): void => { window.removeEventListener('message', handleMessage) })
  return { charts, clear: (): void => { charts.value = [] } }
}
