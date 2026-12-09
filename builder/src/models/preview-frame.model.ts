export type PreviewFrameProps = {
  iframeSrc: string
  stockIframeSrc: string
  setIframe: (element: HTMLIFrameElement | null) => void
  onPreviewLoad: () => void
  onPreviewError: () => void
}
