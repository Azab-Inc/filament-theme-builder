import { expect, type Page, type Route } from '@playwright/test'
import { demoBaseUrl } from '../urls'

export const VISUAL_VIEWPORTS: Readonly<Record<'desktop' | 'mobile', { width: number; height: number }>> = {
  desktop: { width: 1280, height: 900 },
  mobile: { width: 390, height: 844 },
}

// The demo avatar provider is an external request; a fixed local image keeps
// screenshot comparisons independent of network availability and remote font rendering.
const DETERMINISTIC_AVATAR_SVG: string = '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><rect width="64" height="64" rx="32" fill="#09090b"/><circle cx="32" cy="25" r="10" fill="#ffffff"/><path d="M15 55c2-10 8-15 17-15s15 5 17 15" fill="#ffffff"/></svg>'

export async function prepareVisualSurface(
  page: Page,
  options: { route: string; mode: 'light' | 'dark'; viewport: 'desktop' | 'mobile'; authenticated: boolean },
): Promise<void> {
  const viewport: { width: number; height: number } = VISUAL_VIEWPORTS[options.viewport]
  await page.setViewportSize(viewport)
  await page.emulateMedia({ colorScheme: options.mode })
  await page.route('https://ui-avatars.com/**', (route: Route): Promise<void> => route.fulfill({
    status: 200,
    contentType: 'image/svg+xml',
    body: DETERMINISTIC_AVATAR_SVG,
  }))
  await page.context().clearCookies()
  const expectedPath: string = new URL(`${demoBaseUrl}${options.route}`).pathname
  if (options.authenticated) {
    // The disposable demo database resets every ten minutes, so create a fresh
    // local session through the test-login redirect instead of reusing a cookie.
    // A reset can race the redirect; retry once with a fresh session.
    for (let attempt: number = 0; attempt < 2; attempt += 1) {
      await page.context().clearCookies()
      await page.goto(
        `${demoBaseUrl}/demo/__ftb-test-login?test_login=local&redirect=${encodeURIComponent(options.route)}`,
        { waitUntil: 'networkidle' },
      )
      if (new URL(page.url()).pathname === expectedPath) break
    }
    expect(new URL(page.url()).pathname).toBe(expectedPath)
  } else {
    await page.goto(`${demoBaseUrl}${options.route}`, { waitUntil: 'networkidle' })
  }
  const expectedDark: boolean = options.mode === 'dark'
  await expect.poll((): Promise<boolean> => page.locator('html').evaluate(
    (root: HTMLElement, dark: boolean): boolean => root.classList.contains('dark') === dark,
    expectedDark,
  ), { timeout: 15_000 }).toBe(true)
}

export async function settleVisualSurface(page: Page): Promise<void> {
  await page.evaluate(async (): Promise<void> => {
    await document.fonts.ready
  })
  await expect.poll((): Promise<boolean> => page.evaluate((): boolean =>
    Array.from(document.images).every((image: HTMLImageElement): boolean => image.complete && image.naturalWidth > 0),
  ), { timeout: 15_000 }).toBe(true)
  await settleVisualCharts(page)
  await settleSidebar(page)
  await page.evaluate((): void => {
    window.scrollTo(0, 0)
  })
}

async function settleSidebar(page: Page): Promise<void> {
  if (await page.locator('.fi-sidebar').count() === 0) return
  const expectedOpen: boolean = await page.evaluate((): boolean => window.innerWidth >= 1024)
  await expect.poll((): Promise<boolean> => page.evaluate(async (open: boolean): Promise<boolean> => {
    const settled: () => boolean = (): boolean => {
      const sidebar: Element | null = document.querySelector('.fi-sidebar')
      const main: HTMLElement | null = document.querySelector<HTMLElement>('.fi-main-ctn')
      if (sidebar === null || sidebar.classList.contains('fi-sidebar-open') !== open || main === null || main.style.display !== 'flex') return false
      const sidebarAnimations: Animation[] = sidebar.getAnimations({ subtree: true })
      const controlled: HTMLElement[] = Array.from(document.querySelectorAll<HTMLElement>('.fi-sidebar [x-show="$store.sidebar.isOpen"]'))
      const initialized: boolean = controlled.every((element: HTMLElement): boolean => {
        const alpineElement: HTMLElement & { _x_doShow?: unknown; _x_isShown?: boolean } = element
        return typeof alpineElement._x_doShow === 'function' && alpineElement._x_isShown === open
      })
      if (!initialized) return false
      if (!open) return true
      const labels: HTMLElement[] = Array.from(document.querySelectorAll<HTMLElement>(
        '.fi-sidebar-item-label, .fi-sidebar-item-badge-ctn, .fi-sidebar-group-btn',
      ))
      const labelsReady: boolean = labels.every((element: HTMLElement): boolean => {
        const bounds: DOMRect = element.getBoundingClientRect()
        const style: CSSStyleDeclaration = getComputedStyle(element)
        return bounds.width > 0 &&
          bounds.height > 0 &&
          style.display !== 'none' &&
          style.visibility !== 'hidden' &&
          style.opacity === '1' &&
          element.className.indexOf('fi-transition-enter') === -1
      })
      return labelsReady && !sidebarAnimations.some((animation: Animation): boolean =>
        animation.playState === 'running',
      )
    }
    if (!settled()) return false
    await new Promise<void>((resolve: () => void): void => {
      requestAnimationFrame((): void => {
        requestAnimationFrame((): void => resolve())
      })
    })
    return settled()
  }, expectedOpen), { timeout: 15_000 }).toBe(true)
  await page.evaluate((): void => {
    const navigation: HTMLElement | null = document.querySelector<HTMLElement>('.fi-main-sidebar .fi-sidebar-nav')
    if (navigation) navigation.scrollTop = 0
  })
}

async function settleVisualCharts(page: Page): Promise<void> {
  await expect.poll((): Promise<boolean> => page.evaluate((): boolean => {
    const canvases: HTMLCanvasElement[] = Array.from(document.querySelectorAll<HTMLCanvasElement>('canvas'))
    if (canvases.length === 0) return true
    const alpineWindow: Window & { Alpine?: { $data?: (element: Element) => { getChart?: () => unknown } } } = window
    const alpine: { $data?: (element: Element) => { getChart?: () => unknown } } | undefined = alpineWindow.Alpine
    if (!alpine?.$data) return false
    const readData: (element: Element) => { getChart?: () => unknown } = alpine.$data
    return canvases.every((canvas: HTMLCanvasElement): boolean => {
      const root: Element | null = canvas.closest('[x-data]')
      if (!root) return true
      try {
        const component: { getChart?: () => unknown } = readData(root)
        return typeof component.getChart === 'function' && component.getChart() !== null
      } catch {
        return false
      }
    })
  }), { timeout: 15_000 }).toBe(true)
  await page.evaluate((): void => {
    const alpineWindow: Window & { Alpine?: { $data?: (element: Element) => { getChart?: () => { update?: (mode: string) => void } | null } } } = window
    const alpine: { $data?: (element: Element) => { getChart?: () => { update?: (mode: string) => void } | null } } | undefined = alpineWindow.Alpine
    if (!alpine?.$data) return
    const readData: (element: Element) => { getChart?: () => { update?: (mode: string) => void } | null } = alpine.$data
    const roots: Element[] = Array.from(document.querySelectorAll('[x-data]'))
    for (const root of roots) {
      try {
        const component: { getChart?: () => { update?: (mode: string) => void } | null } = readData(root)
        const chart: { update?: (mode: string) => void } | null = typeof component.getChart === 'function' ? component.getChart() : null
        if (chart && typeof chart.update === 'function') chart.update('none')
      } catch {
        // Non-chart Alpine components can expose getChart without an initialized chart.
      }
    }
  })
}
