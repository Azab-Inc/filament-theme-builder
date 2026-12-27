import { describe, expect, it } from 'vitest'
import { parseAnalyticsConfig } from '@/utils/analytics-config-validator'
import { isValidClarityProjectId } from '@/utils/clarity-project-id'
import { parseAnalyticsConsent } from '@/utils/analytics-consent-value'
import { clarityTagUrl } from '@/utils/clarity-tag-url'

describe('analytics configuration validation', (): void => {
  it('accepts valid enabled and disabled payloads', (): void => {
    expect(parseAnalyticsConfig({ version: 1, enabled: true, projectId: 'abc123def4' })).toEqual({
      enabled: true,
      projectId: 'abc123def4',
    })
    expect(parseAnalyticsConfig({ version: 1, enabled: false, projectId: null })).toEqual({
      enabled: false,
      projectId: null,
    })
  })

  it('fails closed for malformed or inconsistent payloads', (): void => {
    const invalidPayloads: ReadonlyArray<unknown> = [
      null,
      undefined,
      'enabled',
      [],
      {},
      { version: 2, enabled: false, projectId: null },
      { version: 1, enabled: true, projectId: null },
      { version: 1, enabled: true, projectId: '' },
      { version: 1, enabled: true, projectId: '../bad' },
      { version: 1, enabled: true, projectId: 'has space' },
      { version: 1, enabled: true, projectId: '<script>' },
      { version: 1, enabled: false, projectId: 'abc123def4' },
      { version: 1, enabled: 'true', projectId: 'abc123def4' },
    ]

    for (const payload of invalidPayloads) {
      expect(parseAnalyticsConfig(payload)).toBeNull()
    }
  })

  it('validates project ids, consent records, and builds only Clarity tag URLs', (): void => {
    expect(isValidClarityProjectId('abc123def4')).toBe(true)
    expect(isValidClarityProjectId('ABC123def4')).toBe(true)
    expect(isValidClarityProjectId('abc')).toBe(false)
    expect(isValidClarityProjectId('abc 123')).toBe(false)
    expect(isValidClarityProjectId('abc123def4?x=1')).toBe(false)
    expect(isValidClarityProjectId(1234567890)).toBe(false)
    expect(parseAnalyticsConsent('granted')).toBe('granted')
    expect(parseAnalyticsConsent('denied')).toBe('denied')
    expect(parseAnalyticsConsent('yes')).toBeNull()
    expect(parseAnalyticsConsent(null)).toBeNull()
    expect(clarityTagUrl('abc123def4')).toBe('https://www.clarity.ms/tag/abc123def4')
  })
})
