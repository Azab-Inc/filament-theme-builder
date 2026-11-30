import type { ThemeLockRecord } from '@/models/theme-lock-record.model'

export type ThemeLockMetadata = {
  version: 1
  entries: ThemeLockRecord[]
}
