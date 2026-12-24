export function useExportClipboard(): { copy: (text: string) => Promise<boolean> } {
  async function copy(text: string): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      const textarea: HTMLTextAreaElement = document.createElement('textarea')
      textarea.value = text
      textarea.setAttribute('readonly', '')
      textarea.style.position = 'fixed'
      textarea.style.opacity = '0'
      document.body.append(textarea)
      textarea.select()
      const copied: boolean = document.execCommand('copy')
      textarea.remove()
      return copied
    }
  }
  return { copy }
}
