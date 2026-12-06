import { computed, ref, type Ref } from 'vue'
import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'

import { useInspector } from '@/composables/use-inspector'
import { createThemeRegistry } from '@/registry/theme-registry'
import type { EditorSection } from '@/models/editor.model'
import type { InspectorTargetEvidence } from '@/models/inspector-target-evidence.model'
import type { InspectorRawSelectorProposal } from '@/models/inspector-raw-selector-proposal.model'

describe('preview inspector guards', (): void => {
  it('clears the selected document on preview reload and rejects foreign or unsupported messages', (): void => {
    const selected: Ref<InspectorTargetEvidence | null> = ref(null)
    const fakeWindow: Window = window
    const iframeElement: HTMLIFrameElement = document.createElement('iframe')
    Object.defineProperty(iframeElement, 'contentWindow', { configurable: true, value: fakeWindow })
    let inspector: ReturnType<typeof useInspector> | undefined
    const wrapper: ReturnType<typeof mount> = mount({
      setup(): Record<string, unknown> {
        inspector = useInspector({
          iframe: ref(iframeElement),
          previewUrl: 'http://127.0.0.1:19080/demo/admin',
          inspectorRegistry: createThemeRegistry(),
          selectedEditorSection: ref<EditorSection>('inspector'),
          rawSelector: ref(''),
          rawSelectorError: ref<string | undefined>(undefined),
          rawSelectorProposal: computed<InspectorRawSelectorProposal>((): InspectorRawSelectorProposal => ({ selector: null, quality: 'none' })),
          uniqueElementIdError: ref<string | undefined>(undefined),
          selectedInspectorEvidence: selected,
        })
        return {}
      },
      template: '<div />',
    })
    const evidence: InspectorTargetEvidence = {
      candidateSelectors: ['.fi-fo-text-input .fi-input'],
      targetSelector: '.fi-fo-text-input .fi-input',
      classNames: ['fi-input'],
      targetId: 'form.product-name',
    }

    inspector?.handleInspectorMessage(new MessageEvent('message', {
      source: fakeWindow,
      origin: 'https://attacker.example',
      data: { type: 'ftb:inspector:select', protocolVersion: 1, target: evidence },
    }))
    expect(selected.value).toBeNull()

    inspector?.handleInspectorMessage(new MessageEvent('message', {
      source: fakeWindow,
      origin: 'http://127.0.0.1:19080',
      data: { type: 'ftb:inspector:select', protocolVersion: 999, target: evidence },
    }))
    expect(selected.value).toBeNull()

    inspector?.handleInspectorMessage(new MessageEvent('message', {
      source: fakeWindow,
      origin: 'http://127.0.0.1:19080',
      data: { type: 'ftb:inspector:select', protocolVersion: 1, target: evidence },
    }))
    expect(selected.value?.targetId).toBe('form.product-name')
    inspector?.onPreviewLoad()
    expect(selected.value).toBeNull()
    wrapper.unmount()
  })
})
