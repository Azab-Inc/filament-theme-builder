import type { ComputedRef, Ref } from 'vue'
import type { ResolveRequest } from '@/models/theme.model'

export type ChartAppearanceFieldModel = {
  request: ComputedRef<ResolveRequest>
  value: ComputedRef<string>
  identity: ComputedRef<string>
  locked: ComputedRef<boolean>
  explicit: ComputedRef<boolean>
  error: Ref<string>
  resetKey: Ref<number>
  setValue: (event: Event) => void
  reset: () => void
}
