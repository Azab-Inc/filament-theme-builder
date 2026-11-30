import type { ThemeLockValue } from '@/models/theme-lock-value.model'
import type { ThemeLockInventoryCategory } from '@/models/theme-lock-inventory-category.model'

export type ThemeLockAdapterSnapshot = { value: ThemeLockValue; category: ThemeLockInventoryCategory; source: string }
