export default function createPreviewOwnership(document: Document, css: Pick<typeof CSS, 'escape'>): {
  apply(assignments: Array<{ id: string; sourceSelector: string; matchIndex: number }>): void
  reconcile(): void
  desired(): Array<{ id: string; sourceSelector: string; matchIndex: number }>
  selector(selector: string): string
  ids(): Set<string>
  hasApplicationOwnedIdCollision(id: string, target: Element): boolean
}
