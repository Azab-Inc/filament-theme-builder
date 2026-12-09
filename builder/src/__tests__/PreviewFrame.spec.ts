import { describe, expect, it, vi, type Mock } from 'vitest'
import { mount, type DOMWrapper } from '@vue/test-utils'

import PreviewFrame from '@/components/PreviewFrame.vue'

describe('PreviewFrame', () => {
  it('preserves the editor-before-preview DOM structure and iframe contract', async () => {
    sessionStorage.clear()
    const setIframe: Mock = vi.fn()
    const onPreviewLoad: Mock = vi.fn()
    const onPreviewError: Mock = vi.fn()
    const wrapper: ReturnType<typeof mount> = mount(PreviewFrame, {
      props: {
        iframeSrc: '/demo/admin?theme=preview',
        stockIframeSrc: '/demo/admin',
        setIframe,
        onPreviewLoad,
        onPreviewError,
      },
      slots: {
        default: '<section data-editor-panel aria-label="Editor panel">Editor controls</section>',
      },
    })

    const workspace: Omit<DOMWrapper<Element>, 'exists'> = wrapper.get('[data-editor-workspace]')
    const iframe: Omit<DOMWrapper<HTMLIFrameElement>, 'exists'> = wrapper.get('iframe')
    expect(Array.from(workspace.element.children).map((element) => element.tagName)).toEqual(['SECTION', 'BUTTON', 'SECTION'])
    expect(wrapper.get('[role="separator"]').attributes()).toMatchObject({
      'aria-label': 'Resize editor and preview',
      'aria-orientation': 'vertical',
    })
    expect(workspace.element.firstElementChild).toBe(wrapper.get('[data-editor-panel]').element)
    expect(iframe.attributes()).toMatchObject({
      src: '/demo/admin?theme=preview',
      title: 'Filament preview',
      class: 'preview-shell__frame preview-shell__frame--current',
    })
    expect(iframe.attributes('data-editor-iframe')).toBeDefined()
    expect(setIframe.mock.calls[0]?.[0]).toBe(iframe.element)

    await iframe.trigger('load')
    expect(onPreviewLoad).toHaveBeenCalledOnce()
    await iframe.trigger('error')
    expect(onPreviewError).toHaveBeenCalledOnce()
    wrapper.unmount()
    expect(setIframe).toHaveBeenLastCalledWith(null)
  })
})
