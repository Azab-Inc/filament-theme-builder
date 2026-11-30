import type { ThemeLockMode } from '@/models/theme-lock-mode.model'
import type { ThemeLockValue } from '@/models/theme-lock-value.model'
import type { ThemeLockValueType } from '@/models/theme-lock-value-type.model'
import type { ThemeLockSourceKind } from '@/models/theme-lock-source-kind.model'

export type ThemeLockRecord = {
  identity: string
  mode: ThemeLockMode
  value: ThemeLockValue
  valueType: ThemeLockValueType
  compatibility: 'filament-5.9'
  source: { kind: ThemeLockSourceKind; path: string }
  integrity: { algorithm: 'SHA-256'; digest: string }
}
