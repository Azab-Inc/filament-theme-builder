import type { ThemeLockMode } from '@/models/theme-lock-mode.model'
import type { ThemeLockSourceKind } from '@/models/theme-lock-source-kind.model'
import type { ThemeLockValue } from '@/models/theme-lock-value.model'
import type { ThemeLockValueType } from '@/models/theme-lock-value-type.model'
import type { ThemeLockInventoryCategory } from '@/models/theme-lock-inventory-category.model'

export type ThemeLockInventoryEntry = {
  identity: string
  path: string
  mode: ThemeLockMode
  category: ThemeLockInventoryCategory
  value?: ThemeLockValue
  resolution: 'resolved' | 'unresolved'
  valueType?: ThemeLockValueType
  source: { kind: ThemeLockSourceKind; path: string }
}
