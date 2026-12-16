import type { ThemeShareError } from '@/models/theme-share-error.model'
import type { ThemeShareRecord } from '@/models/theme-share-record.model'

export type ThemeShareFetchResult =
  | { ok: true; value: ThemeShareRecord }
  | { ok: false; error: ThemeShareError }
