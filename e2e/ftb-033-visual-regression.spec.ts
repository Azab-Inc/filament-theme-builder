import { expect, test, type Locator, type Page } from '@playwright/test'
import { prepareVisualSurface, settleVisualSurface } from './support/ftb-033-visual-fixture'
import { journeyBudget } from './support/verification-timeouts'

test.skip(process.env.COMPOSE_E2E !== '1', 'Requires the existing Compose gateway.')
test.setTimeout(journeyBudget.multiSurface)

const modes: readonly ('light' | 'dark')[] = ['light', 'dark']
const viewports: readonly ('desktop' | 'mobile')[] = ['desktop', 'mobile']
const forcedStates: readonly string[] = [
  'FormValidationState',
  'FormFocusState',
  'TableEmptyState',
  'TableLoadingState',
  'TableSelectedRowState',
  'ActionLoadingState',
  'ModalOpenState',
  'NotificationVisibleState',
  'HoverState',
  'DisabledState',
]

const surfaces: readonly { id: string; route: string; heading: string; authenticated: boolean }[] = [
  { id: 'showcase-index', route: '/demo/admin/showcase', heading: 'Showcase', authenticated: false },
  { id: 'dashboard', route: '/demo/admin', heading: 'Dashboard', authenticated: true },
  { id: 'forms-showcase', route: '/demo/admin/forms-showcase', heading: 'Forms & Schemas', authenticated: true },
  { id: 'form-variants', route: '/demo/admin/forms-showcase?coverage=variants', heading: 'Forms & Schemas', authenticated: true },
  { id: 'tables-showcase', route: '/demo/admin/tables-showcase', heading: 'Tables', authenticated: true },
  { id: 'infolists-showcase', route: '/demo/admin/infolists-showcase', heading: 'Infolists', authenticated: true },
  { id: 'actions-showcase', route: '/demo/admin/actions-showcase', heading: 'Actions & Modals', authenticated: true },
  { id: 'notifications-showcase', route: '/demo/admin/notifications-showcase', heading: 'Notifications', authenticated: true },
  { id: 'chart-appearance-showcase', route: '/demo/admin/chart-appearance-showcase', heading: 'Chart appearance', authenticated: true },
  { id: 'chart-fixtures-showcase', route: '/demo/admin/chart-fixtures-showcase', heading: 'Chart fixtures', authenticated: true },
  { id: 'login', route: '/demo/admin/login', heading: 'Sign in', authenticated: false },
]

test.describe('showcase families visual regression', (): void => {
  for (const surface of surfaces) {
    for (const mode of modes) {
      for (const viewport of viewports) {
        test(`${surface.id} ${mode} ${viewport}`, async ({ page }: { page: Page }): Promise<void> => {
          await prepareVisualSurface(page, {
            route: surface.route,
            mode,
            viewport,
            authenticated: surface.authenticated,
          })
          await expect(page.getByRole('heading', { name: surface.heading, exact: true }).first()).toBeVisible()
          if (surface.id === 'dashboard') {
            await expect(page.locator('.fi-wi-custom-content')).toHaveText('Custom widget content')
            await expect(page.locator('.fi-account-widget')).toBeVisible()
          }
          if (surface.id === 'showcase-index') await expect(page.locator('.fi-filament-info-widget')).toBeVisible()
          if (surface.id === 'forms-showcase') {
            await expect(page.locator('.fi-sc-flex').filter({ hasText: 'Flex layout primary note' })).toBeVisible()
            await expect(page.getByRole('img', { name: 'Fixture image layout' })).toBeVisible()
            await expect(page.locator('.fi-input-wrp').first()).toBeVisible()
          }
          if (surface.id === 'actions-showcase') {
            const support: Locator = page.locator('[data-surface="SupportPrimitives"]')
            for (const selector of ['.fi-avatar','.fi-breadcrumbs','.fi-icon-btn','.fi-link']) await expect(support.locator(`${selector}:visible`)).toHaveCount(2)
            await expect(support.locator('.fi-loading-section')).toBeVisible()
            await expect(support.locator('.fi-pagination')).toBeVisible()
          }
          if (surface.id === 'form-variants') await expect(page.locator('[data-form-variants] .fi-fo-table-repeater')).toBeVisible()
          if (surface.id === 'infolists-showcase') await expect(page.locator('.fi-in-code')).toContainText('DEMO-CHAIR-001')
          if (surface.id === 'chart-appearance-showcase') await expect(page.locator('.fi-wi-chart canvas')).toHaveCount(3)
          if (surface.id === 'chart-fixtures-showcase') await expect(page.locator('.fi-wi-chart canvas')).toHaveCount(8)
          await settleVisualSurface(page)
          await expect(page).toHaveScreenshot(`${surface.id}-${mode}-${viewport}.png`, { fullPage: true })
        })
      }
    }
  }
})

test.describe('forced component states visual regression', (): void => {
  for (const state of forcedStates) {
    for (const mode of modes) {
      test(`${state} ${mode} desktop`, async ({ page }: { page: Page }): Promise<void> => {
        await prepareVisualSurface(page, {
          route: `/demo/admin/states-showcase?state=${state}`,
          mode,
          viewport: 'desktop',
          authenticated: true,
        })
        await expect(page.getByRole('heading', { name: 'Forced states', exact: true })).toBeVisible()
        await expect(page.locator(`[data-showcase-state="${state}"]`)).toBeVisible()
        await settleVisualSurface(page)
        await expect(page).toHaveScreenshot(`forced-${state}-${mode}-desktop.png`, { fullPage: true })
      })
    }
  }
})
