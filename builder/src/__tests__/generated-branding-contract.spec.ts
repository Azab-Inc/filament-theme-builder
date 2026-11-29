import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createDefaultPanelBrandingSettings } from '@/utils/panel-branding-validation'
import { exportPanelProviderBrandingPhp } from '@/utils/panel-branding-export'
import type { PanelBrandingSettings } from '@/models/panel-branding.model'

type ConsumerCall = { name: string; arguments: unknown[] }

describe('generated branding consumer harness', (): void => {
  it('runs literal exporter output through PHP lint and an independent consumer', (): void => {
    const settings: PanelBrandingSettings = {
      ...createDefaultPanelBrandingSettings(),
      appName: 'Consumer Admin',
      logoHeight: '3rem',
      contentWidth: '5xl',
      sidebar: 'fully-collapsible',
      topNavigation: false,
      explicitSettings: ['appName', 'logoHeight', 'contentWidth', 'sidebar', 'topNavigation'],
    }
    const exported: string = exportPanelProviderBrandingPhp(settings)
    const fixture: string = readFileSync(join(process.cwd(), 'src/__tests__/fixtures/generated-branding-contract.php'), 'utf8')
    const generatedMethods: string = exported.split('\n').filter((line: string): boolean => line.startsWith('->')).join('\n')
    const source: string = fixture.replace('__GENERATED_EXPORT__', `use Filament\\Support\\Enums\\Width;\n\n    $panel = (new ConsumerPanel)${generatedMethods};`)
    const directory: string = mkdtempSync(join(tmpdir(), 'ftb-branding-consumer-'))
    const filename: string = join(directory, 'consumer.php')
    try {
      writeFileSync(filename, source)
      expect(execFileSync('php', ['-l', filename], { encoding: 'utf8' })).toContain('No syntax errors detected')
      const calls: ConsumerCall[] = JSON.parse(execFileSync('php', [filename], { encoding: 'utf8' })) as ConsumerCall[]
      expect(calls).toEqual([
        { name: 'brandName', arguments: ['Consumer Admin'] },
        { name: 'brandLogoHeight', arguments: ['3rem'] },
        { name: 'maxContentWidth', arguments: ['5xl'] },
        { name: 'sidebarCollapsibleOnDesktop', arguments: [false] },
        { name: 'sidebarFullyCollapsibleOnDesktop', arguments: [true] },
        { name: 'topNavigation', arguments: [false] },
      ])
    } finally {
      rmSync(directory, { recursive: true, force: true })
    }
  })
})
