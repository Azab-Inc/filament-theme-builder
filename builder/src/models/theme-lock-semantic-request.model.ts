import type { ResolveRequest, ThemeScope } from '@/models/theme.model'

export type SemanticRequest = ResolveRequest & { scope: ThemeScope }
