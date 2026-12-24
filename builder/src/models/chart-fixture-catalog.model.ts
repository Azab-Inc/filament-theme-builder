import type { ChartFixtureDefinition } from '@/models/chart-fixture-definition.model'

export type ChartFixtureCatalog = {
  readonly contract: 'ftb-demo-chart-fixtures@1'
  readonly schemaVersion: 1
  readonly pages: Readonly<Record<string, readonly string[]>>
  readonly charts: Readonly<Record<string, ChartFixtureDefinition>>
}
