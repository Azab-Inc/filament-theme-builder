import type { ThemeLockSkipReason } from '@/models/theme-lock-skip-reason.model'

export type ThemeLockOperationResult = {
  ok: boolean
  applied: string[]
  skipped: Array<{ identity: string; reason: ThemeLockSkipReason }>
  error?: 'resolution-failed' | 'conflict' | 'invalid-operation' | 'storage-unavailable'
}
