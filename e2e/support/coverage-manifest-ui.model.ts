export type CoverageUiSnapshot = {
  schema: string | null
  minimumSupported: string | null
  latestTested: string | null
  counts: {
    total: number
    supported: number
    partial: number
    missing: number
    notApplicable: number
  }
  gate: {
    objectiveReady: boolean
    blockingCount: number
  }
  ids: string[]
  statuses: string[]
}
