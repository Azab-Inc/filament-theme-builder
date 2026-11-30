import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { useThemeStore } from '@/stores/theme'
import { createThemeRegistry } from '@/registry/theme-registry'
import { projectPadding } from '@/utils/padding-projection'
import { projectBorderEdges } from '@/utils/border-edge-projection'
import type { PaddingCssRule } from '@/models/padding-projection.model'
import type { BorderProjectionRule } from '@/utils/border-edge-projection'
import { resolvePadding } from '@/utils/padding-resolver'
import { resolveBorderEdge } from '@/utils/border-edge-resolver'
import { paddingLockIdentity, borderLockIdentity } from '@/utils/theme-lock-adapters'
import { resolveThemeLockSnapshot } from '@/utils/theme-lock-adapters'
import { createDefaultCurrentThemeState } from '@/utils/foundation-defaults'
import type { ThemeStateCurrent } from '@/models/theme.model'
import type { PaddingContext, PaddingEdge, PaddingRecord } from '@/models/padding.model'
import type { BorderEdgeAction } from '@/composables/use-theme-border-actions'
import type { ThemeLockOperationResult } from '@/models/theme-lock-operation-result.model'
import PaddingTargetRow from '@/components/PaddingTargetRow.vue'
import type { PaddingReadResult } from '@/models/padding.model'

const registry: ReturnType<typeof createThemeRegistry> = createThemeRegistry()
type PaddingCase = { edge: 'top' | 'bottom'; value: string | number; peer: 'right' | 'left'; peerValue: string }
type BorderCase = { edge: 'top' | 'bottom'; property: 'width' | 'style'; value: string | number; peerProperty: 'style' | 'width'; peerValue: string | number }

describe('theme lock padding and border adapters', (): void => {
  it('locks the canonical padding identity from the real UI button', async (): Promise<void> => {
    localStorage.clear(); const pinia: ReturnType<typeof createPinia> = createPinia(); setActivePinia(pinia)
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    const context: PaddingContext = { scope: 'component', targetId: 'buttons.default' }
    store.setPadding({ operation: 'set', context, edges: { top: '4px' } })
    const read: (request: import('@/models/padding.model').PaddingReadRequest) => PaddingReadResult = (): PaddingReadResult => ({
      resolved: { targetId: 'buttons.default', edges: Object.fromEntries((['top', 'right', 'bottom', 'left'] as const).map((edge: PaddingEdge): [PaddingEdge, { edge: PaddingEdge; value: string; source: 'component'; explicit: boolean; native: boolean }] => [edge, { edge, value: '4px', source: 'component', explicit: true, native: false }])) as PaddingReadResult['resolved']['edges'] },
      selectedContext: context,
      explicitEdges: ['top', 'right', 'bottom', 'left'],
    })
    const wrapper: ReturnType<typeof mount> = mount(PaddingTargetRow, { props: { target: { id: 'buttons.default', sectionId: 'buttons', status: 'supported', targetKind: 'leaf' }, context, contextKey: 'component:buttons.default', label: 'Button', read, set: (): void => undefined, reset: (): void => undefined }, global: { plugins: [pinia], stubs: { PaddingEdgeEditor: true } } })
    await wrapper.find('.theme-value-lock__button').trigger('click')
    const expectedIdentity: string = paddingLockIdentity({ ...context, edges: {} }, 'top')
    expect(store.theme.locks.entries.some(({ identity }: { identity: string }): boolean => identity === expectedIdentity)).toBe(true)
    expect(expectedIdentity.startsWith('theme.padding.')).toBe(true)
  })

  it('resolves a supported component padding lock before an explicit record exists', async (): Promise<void> => {
    localStorage.clear(); setActivePinia(createPinia())
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    const identity: string = paddingLockIdentity({ scope: 'component', targetId: 'forms.input', edges: {} }, 'top')
    const result: ThemeLockOperationResult = await store.lockValue(identity)
    expect(result, JSON.stringify(result)).toMatchObject({ ok: true, applied: [identity] })
  })

  it.each([
    { scope: 'global' as const },
    { scope: 'section' as const, sectionId: 'buttons' },
    { scope: 'variant' as const, targetId: 'buttons.default', variantId: 'primary' },
    { scope: 'state' as const, targetId: 'buttons.default', variantId: 'primary', stateId: 'hover' },
  ])('resolves inherited %s padding locks through the canonical adapter', (context: PaddingContext): void => {
    const identity: string = paddingLockIdentity({ ...context, edges: {} } as PaddingRecord, 'top')
    expect(resolveThemeLockSnapshot(createDefaultCurrentThemeState(), identity, registry)).not.toBeNull()
  })

  it.each([
    { edge: 'top' as const, value: '8px', peer: 'right' as const, peerValue: '4px' },
    { edge: 'bottom' as const, value: 0, peer: 'left' as const, peerValue: '2px' },
  ])('freezes effective padding child while parent/reset changes and peer remains editable', async ({ edge, value, peer, peerValue }: PaddingCase): Promise<void> => {
    localStorage.clear(); setActivePinia(createPinia())
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    const context: PaddingContext = { scope: 'component', targetId: 'buttons.default' }
    store.setPadding({ operation: 'set', context: { scope: 'global' }, edges: { [edge]: '1px' } })
    store.setPadding({ operation: 'set', context, edges: { [edge]: value } })
    const identity: string = paddingLockIdentity(store.theme.padding.find((record: ThemeStateCurrent['padding'][number]): boolean => record.scope === 'component')!, edge)
    expect(identity).not.toBe('')
    const lock: ThemeLockOperationResult = await store.lockValue(identity)
    expect(lock.ok).toBe(true)
    store.setPadding({ operation: 'set', context, edges: { [edge]: '54px', [peer]: peerValue } })
    expect(store.lastMutationResult.skipped).toContainEqual({ identity, reason: 'locked' })
    expect(store.lastMutationResult.applied.some((candidate: string): boolean => candidate === paddingLockIdentity({ ...context, edges: {} } as PaddingRecord, peer))).toBe(true)
    expect(store.theme.padding.find((record: ThemeStateCurrent['padding'][number]): boolean => record.scope === 'component')?.edges[edge]).toBe(String(value))
    store.setPadding({ operation: 'set', context: { scope: 'global' }, edges: { [edge]: '99px' } })
    store.resetPadding({ operation: 'reset', context, resetEdges: [edge] })
    store.setPadding({ operation: 'set', context, edges: { [peer]: peerValue } })
    const state: ThemeStateCurrent = store.theme as unknown as ThemeStateCurrent
    expect(resolvePadding(state, registry, { targetId: 'buttons.default' }).edges[edge].value).toBe(String(value))
    expect(resolvePadding(state, registry, { targetId: 'buttons.default' }).edges[peer].value).toBe(peerValue)
    expect(projectPadding(state, registry).rules.some((rule: PaddingCssRule): boolean => rule.declarations[edge] === String(value))).toBe(true)
    expect(store.unlockValue(identity).ok).toBe(true)
    expect(resolvePadding(store.theme as unknown as ThemeStateCurrent, registry, { targetId: 'buttons.default' }).edges[edge].value).toBe(String(value))
  })

  it.each([
    { edge: 'top' as const, property: 'width' as const, value: 0, peerProperty: 'style' as const, peerValue: 'none' },
    { edge: 'bottom' as const, property: 'style' as const, value: 'none', peerProperty: 'width' as const, peerValue: 3 },
  ])('freezes border edge/property with dark inheritance and ring/focus projection', async ({ edge, property, value, peerProperty, peerValue }: BorderCase): Promise<void> => {
    localStorage.clear(); setActivePinia(createPinia())
    const store: ReturnType<typeof useThemeStore> = useThemeStore()
    const base: BorderEdgeAction = { targetId: 'table.container', controlId: 'border', edge, scope: 'global', property, value, mode: 'light' }
    store.setBorderEdge(base)
    store.setBorderEdge({ ...base, property: peerProperty, value: peerValue })
    const identity: string = borderLockIdentity(store.theme.borderEdges.find((record: ThemeStateCurrent['borderEdges'][number]): boolean => record.property === property)!, 'light')
    expect(identity).not.toBe('')
    const lock: ThemeLockOperationResult = await store.lockValue(identity)
    expect(lock.ok, JSON.stringify(lock)).toBe(true)
    store.setBorderEdge({ ...base, value: property === 'width' ? 4 : 'solid', mode: 'dark' })
    store.resetBorderEdge({ ...base, mode: 'light' })
    const state: ThemeStateCurrent = store.theme as unknown as ThemeStateCurrent
    expect(resolveBorderEdge(state, registry, { targetId: base.targetId, mode: 'light' }, edge, property).value).toBe(value)
    expect(resolveBorderEdge(state, registry, { targetId: base.targetId, mode: 'light' }, edge, peerProperty).value).toBe(peerValue)
    expect(projectBorderEdges(state, 'light').some((rule: BorderProjectionRule): boolean => rule.declarations[`border-${edge}-${property}`] !== undefined)).toBe(true)
    expect(projectBorderEdges(state, 'light').some((rule: BorderProjectionRule): boolean => rule.declarations['--tw-ring-shadow'] === '0 0 #0000')).toBe(true)
    expect(store.unlockValue(identity).ok).toBe(true)
  })
})
