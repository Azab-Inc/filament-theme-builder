export type CoverageReadEnvelope = {
  schemaVersion: number
  read: {
    themeId: string
    revision: number
    mode: 'shared'
    target: { kind: 'coverage' }
    effective: null
    provenance: 'derived'
    coverage: {
      manifest: {
        schema: string
        minimumSupportedFilament: string
        latestTestedFilament: string
        entries: Array<{
          id: string
          family: string
          status: string
          registryRefs: string[]
          showcaseRefs: string[]
          evidence: string
        }>
      }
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
        blockingIds: string[]
      }
    }
  }
}
