import type { ThemeMutationSkipReason } from '@/models/theme-mutation-skip-reason.model'

export type ThemeMutationResult = {
  ok: boolean
  applied: string[]
  skipped: Array<{ identity: string; reason: ThemeMutationSkipReason }>
  error?: 'invalid-operation' | 'resolution-failed' | 'conflict' | 'storage-unavailable'
}
