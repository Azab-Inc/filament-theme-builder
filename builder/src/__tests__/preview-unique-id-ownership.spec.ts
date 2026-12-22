import { describe, expect, it } from 'vitest'
import createPreviewOwnership from '../../../demo/resources/js/preview-ownership.mjs'
import type { UniqueElementIdAssignment } from '@/models/unique-element-id-assignment.model'

function createBridge(doc: Document): ReturnType<typeof createPreviewOwnership> {
  return createPreviewOwnership(doc, { escape: (value: string): string => value })
}

function fixture(): { doc: Document; bridge: ReturnType<typeof createBridge>; assignment: UniqueElementIdAssignment; host: Element; target: Element } {
  const doc: Document = document.implementation.createHTMLDocument('Preview')
  doc.body.innerHTML = '<div class="sample"></div><div class="sample"></div>'
  const assignment: UniqueElementIdAssignment = { id: 'chosen-id', sourceSelector: '.sample', matchIndex: 1 }
  const bridge: ReturnType<typeof createBridge> = createBridge(doc)
  bridge.apply([assignment])
  return { doc, bridge, assignment, host: doc.querySelectorAll('.sample')[0]!, target: doc.querySelectorAll('.sample')[1]! }
}

describe('preview unique-ID ownership after DOM morphs', (): void => {
  it('removes a cloned managed ID on collision and retries the saved assignment afterward', (): void => {
    const { bridge, assignment, host, target }: ReturnType<typeof fixture> = fixture()
    const replacement: Element = target.cloneNode(true) as Element
    target.replaceWith(replacement)
    bridge.reconcile()
    host.id = assignment.id
    bridge.reconcile()
    expect(host.id).toBe(assignment.id)
    expect(replacement.hasAttribute('id')).toBe(false)
    expect(replacement.hasAttribute('data-ftb-unique-id')).toBe(false)
    expect(bridge.desired()).toEqual([assignment])
    host.removeAttribute('id')
    bridge.reconcile()
    expect(replacement.id).toBe(assignment.id)
    expect(replacement.getAttribute('data-ftb-unique-id')).toBe('true')
  })

  it('does not delete an application ID subsequently placed on a formerly managed node', (): void => {
    const { bridge, target }: ReturnType<typeof fixture> = fixture()
    target.id = 'application-owned'
    bridge.apply([])
    expect(target.id).toBe('application-owned')
    expect(target.hasAttribute('data-ftb-unique-id')).toBe(false)
  })

  it('limits generated ID selectors to managed elements without adding specificity', (): void => {
    const { doc, bridge, assignment, host, target }: ReturnType<typeof fixture> = fixture()
    host.id = assignment.id
    expect([...doc.querySelectorAll(bridge.selector(`#${assignment.id}`))]).toEqual([target])
    expect(bridge.selector(`#${assignment.id}:hover`)).toBe('#chosen-id:where([data-ftb-unique-id="true"]):hover')
    expect(bridge.selector(`#${assignment.id}:focus`)).toBe('#chosen-id:where([data-ftb-unique-id="true"]):focus')
    expect(bridge.selector('.fi-btn:hover')).toBe('.fi-btn:hover')
  })
})
