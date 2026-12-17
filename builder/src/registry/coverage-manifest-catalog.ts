import type { CoverageFamily } from '@/models/coverage-family.model'
import type { CoverageStatus } from '@/models/coverage-status.model'

export const COVERAGE_FAMILIES: readonly CoverageFamily[] = ['widgets', 'layouts', 'forms', 'infolists', 'tables', 'actions', 'notifications', 'support', 'panel']
export const COVERAGE_STATUSES: readonly CoverageStatus[] = ['supported', 'partial', 'missing']
