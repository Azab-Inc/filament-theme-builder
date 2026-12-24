import type { Mock } from 'vitest'
import type { MockDataset } from './chart-export-mock-dataset.model'

export type MockChart = {
  data: { datasets: MockDataset[] }
  update: Mock
}
