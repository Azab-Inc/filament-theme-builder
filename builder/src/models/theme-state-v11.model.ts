import type { ChartThemeState } from '@/models/chart-theme-state.model'
import type { ThemeStateV10 } from '@/models/theme.model'

export type ThemeStateV11 = Omit<ThemeStateV10, 'schemaVersion'> & { schemaVersion: 11; charts: ChartThemeState }
