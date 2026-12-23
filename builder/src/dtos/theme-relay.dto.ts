export type RelayBootstrapDto = {
  version: 1
  origin: string
  host: string
  csrfToken: string
  enabled: true
}

export type PairingCreatedDto = {
  version: 1
  pairingId: string
  status: 'pending'
  expiresAt: number
}

export type PairingStatusDto = {
  version: 1
  pairingId: string
  status: 'pending' | 'approved' | 'expired' | 'disconnected'
  expiresAt: number
  claimId?: string
  sessionId?: string
  sessionExpiresAt?: number
  clientLabel?: string
}

export type OperationResultStatusDto = {
  version: 1
  operationId: string
  kind: 'list' | 'export' | 'import' | 'padding-read' | 'lock-inventory' | 'lock-read' | 'lock-preview'
  status: 'pending' | 'approved' | 'rejected' | 'expired' | 'disconnected'
  recordId?: string
  errorCategory?: string
  errorDetails?: { field?: string; expected?: string | string[]; nextStep?: string }
}

export type OperationNoticeDto = { operationId: string; kind: OperationResultStatusDto['kind']; status: OperationResultStatusDto['status']; themeId?: string }
export type RelayPayloadDto = { version: 1; operationId: string; payload: string; filename: string; proposedName: string; digest: string; byteLength: number }
 export type ImportPreviewDto = { sourceVersion: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11; targetVersion: 11; migrationPath: number[]; displayName: string; summary: string[]; warnings: import('@/models/theme-import-warning.model').ThemeImportWarning[]; payloadDigest: string; candidateDigest?: string; byteLength: number; mutationResult?: import('@/models/theme-mutation-result.model').ThemeMutationResult }
export type ApplyGrantDto = { version: 1; status: 'pending'; grantId: string; grantExpiresAt: number }
