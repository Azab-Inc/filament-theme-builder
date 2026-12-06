import type { ThemeMutationSkipReason } from '@/models/theme-mutation-skip-reason.model'
import type { ThemeLockValue } from '@/models/theme-lock-value.model'

export type ThemeMutationResult = {
  ok: boolean
  applied: string[]
  skipped: Array<{ identity: string; reason: ThemeMutationSkipReason }>
  themeId?: string
  revision?: number
  effectiveDiff?: Array<{ identity: string; before: ThemeLockValue | null; after: ThemeLockValue | null }>
  persisted?: boolean
  previewStatus?: 'applied' | 'rejected' | 'pending' | 'unavailable'
  previewAck?: { nonce?: string; themeId: string; revision: number; mode?: 'light' | 'dark'; identities: string[] }
  observed?: false
  error?: 'invalid-operation' | 'resolution-failed' | 'conflict' | 'storage-unavailable'
}
