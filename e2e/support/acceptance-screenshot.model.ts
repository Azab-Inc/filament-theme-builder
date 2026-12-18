export type AcceptanceScreenshotMetadata = {
  issue: string
  viewport: string
  mode: string
  sourceIdentity: string
  capturedAt: string
}

export type AcceptanceScreenshotOptions = Omit<AcceptanceScreenshotMetadata, 'capturedAt'>
