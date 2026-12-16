import type { ThemeShareCreated } from '@/models/theme-share-created.model'
import type { ThemeShareError } from '@/models/theme-share-error.model'

export type ThemeShareCreateResult =
  | { ok: true; value: ThemeShareCreated }
  | { ok: false; error: ThemeShareError }
