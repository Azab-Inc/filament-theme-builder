import { clarityFrame } from '@/utils/clarity-frame'

export function useClarityRuntime(): { activate: (projectId: string) => void; deactivate: () => void } {
  let frame: HTMLIFrameElement | null = null

  function record(event: MouseEvent): void {
    if (!event.isTrusted || !(event.target instanceof Element)) return
    const action: string | null | undefined = event.target.closest('button')?.getAttribute('aria-label')
    // Opaque sandbox origins require '*'. Only fixed literals go to the owned window.
    if (action === 'Open export handoff') frame?.contentWindow?.postMessage('export_open', '*')
    if (action === 'Inspector') frame?.contentWindow?.postMessage('inspector_toggle', '*')
  }

  function activate(projectId: string): void {
    if (frame || window !== window.top) return
    frame = document.createElement('iframe')
    frame.hidden = true
    frame.title = 'Optional analytics'
    frame.dataset.ftbClarity = 'true'
    frame.setAttribute('sandbox', 'allow-scripts')
    frame.setAttribute('credentialless', '')
    frame.setAttribute('referrerpolicy', 'no-referrer')
    frame.src = clarityFrame(projectId)
    document.body.append(frame)
    document.addEventListener('click', record, true)
  }

  function deactivate(): void {
    document.removeEventListener('click', record, true)
    frame?.remove()
    frame = null
  }

  return { activate, deactivate }
}
