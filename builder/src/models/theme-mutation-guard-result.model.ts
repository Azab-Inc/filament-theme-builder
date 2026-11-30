import type { ThemeMutationResult } from '@/models/theme-mutation-result.model'
import type { ThemeStateCurrent } from '@/models/theme.model'

export type ThemeMutationGuardResult = { state: ThemeStateCurrent | null; result: ThemeMutationResult }
