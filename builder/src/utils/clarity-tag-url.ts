const CLARITY_TAG_ORIGIN: string = 'https://www.clarity.ms/tag/'

export function clarityTagUrl(projectId: string): string {
  return `${CLARITY_TAG_ORIGIN}${encodeURIComponent(projectId)}`
}
