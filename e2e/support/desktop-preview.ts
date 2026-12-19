import { expect, test, type Frame, type Locator, type Page } from '@playwright/test'

export const desktopViewport: { width: number; height: number } = { width: 1920, height: 1080 }

export async function desktopPreview(page: Page): Promise<Frame> {
  await page.setViewportSize(desktopViewport)
  await page.getByRole('button', { name: 'Desktop', exact: true }).click()
  const iframe: Locator = page.locator('iframe[title="Filament preview"]')
  await expect(iframe).toBeVisible()
  await expect(iframe.contentFrame().locator('.fi-sidebar')).toBeVisible()
  const frame: Frame | null = await (await iframe.elementHandle()).contentFrame()
  if (!frame) throw new Error('Filament preview detached')
  await expect(frame.locator('#ftb-managed-theme')).toBeAttached()
  return frame
}

export async function reloadPreview(frame: Frame): Promise<void> {
  const navigation: Promise<Frame> = frame.page().waitForEvent('framenavigated', (candidate: Frame): boolean => candidate === frame)
  await frame.evaluate((): void => location.reload())
  await navigation
  await frame.waitForLoadState('load')
  await expect(frame.locator('#ftb-managed-theme')).toBeAttached()
}

export function resourceBadges(frame: Frame): Locator {
  return frame.locator('.fi-sidebar-item-badge-ctn .fi-badge')
}

export async function profileTrigger(frame: Frame): Promise<Locator> {
  const triggers: Locator = frame.locator('.fi-user-menu-trigger')
  try {
    await expect(triggers.first()).toBeVisible({ timeout: 30_000 })
    return triggers.first()
  } catch (error) {
    // Keep cookies, query parameters, account names and page content out of test artifacts.
    const state: unknown = await frame.evaluate((): object => ({
      path: location.pathname.slice(0, 120), viewport: [innerWidth, innerHeight], ready: document.readyState,
      projected: !!document.querySelector('#ftb-managed-theme'), loginForm: !!document.querySelector('input[type=password]'),
      logoutAvailable: !!document.querySelector('form[action$="/logout"]'),
      menus: document.querySelectorAll('.fi-user-menu-trigger').length,
    })).catch((): object => ({ detached: frame.isDetached() }))
    await test.info().attach('profile-preview-state', { body: JSON.stringify(state), contentType: 'application/json' })
    throw error
  }
}
