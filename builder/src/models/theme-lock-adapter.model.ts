import type { ThemeMode } from '@/models/foundations.model'
import type { ThemeStateCurrent } from '@/models/theme.model'
import type { ThemeLockValue } from '@/models/theme-lock-value.model'
import type { FilamentRegistry } from '@/models/theme-registry.model'
import type { ThemeLockAdapterSnapshot } from '@/models/theme-lock-adapter-snapshot.model'

export type ThemeLockAdapter = {
  resolve: (state: ThemeStateCurrent, identity: string, mode: ThemeMode | 'shared', registry: FilamentRegistry) => ThemeLockAdapterSnapshot | null
  materialize: (state: ThemeStateCurrent, identity: string, mode: ThemeMode | 'shared', value: ThemeLockValue, previous?: ThemeStateCurrent) => boolean
}
