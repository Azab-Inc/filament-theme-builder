import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { exportPanelProviderBrandingPhp } from '@/utils/panel-branding-export'
import { createDefaultPanelBrandingSettings } from '@/utils/panel-branding-validation'
import type { PanelBrandingSettings } from '@/models/panel-branding.model'

describe('real installed Filament branding consumer', (): void => {
  it('runs generated output against the installed vendor Panel class without demo providers', (): void => {
    const settings: PanelBrandingSettings = {
      ...createDefaultPanelBrandingSettings(),
       appName: 'Installed Filament', logoHeight: '3rem', contentWidth: '5xl', sidebar: 'fully-collapsible', topNavigation: false, topbar: false,
       explicitSettings: ['appName', 'logoHeight', 'contentWidth', 'sidebar', 'topNavigation', 'topbar'],
    }
    const exported: string = exportPanelProviderBrandingPhp(settings)
    const fixture: string = readFileSync(join(process.cwd(), 'src/__tests__/fixtures/real-filament-branding-consumer.php'), 'utf8')
    const generatedMethods: string = exported.split('\n').filter((line: string): boolean => line.startsWith('->')).join('\n')
    const generatedHeader: string = exported.split('\n').filter((line: string): boolean => !line.startsWith('->')).join('\n')
    const source: string = fixture.replace('/* GENERATED_EXPORT_INSERTION_POINT */', `${generatedHeader}\n\$panel = (new \\Filament\\Panel)${generatedMethods};`)
    const directory: string = mkdtempSync(join(tmpdir(), 'ftb-real-filament-'))
    const filename: string = join(process.cwd(), '../demo/storage/app/real-filament-branding-consumer.php')
    try {
      writeFileSync(filename, source)
      const lint: string = execFileSync('docker', ['compose', '-f', '../compose.dev.yaml', 'exec', '-T', 'demo-php', 'php', '-l', '/var/www/html/storage/app/real-filament-branding-consumer.php'], { cwd: process.cwd(), encoding: 'utf8' })
      expect(lint).toContain('No syntax errors detected')
      let output: string
      try {
        output = execFileSync('docker', ['compose', '-f', '../compose.dev.yaml', 'exec', '-T', 'demo-php', 'php', '/var/www/html/storage/app/real-filament-branding-consumer.php'], { cwd: process.cwd(), encoding: 'utf8' })
      } catch (error) {
        const failure: { stderr?: string; stdout?: string } = error as { stderr?: string; stdout?: string }
        throw new Error(failure.stderr || failure.stdout || 'real Filament consumer failed')
      }
       expect(JSON.parse(output) as unknown).toEqual({ brandName: 'Installed Filament', logoHeight: '3rem', contentWidth: '5xl', sidebarCollapsible: false, sidebarFullyCollapsible: true, topNavigation: false, topbar: false })
    } finally {
      rmSync(filename, { force: true })
      rmSync(directory, { recursive: true, force: true })
    }
  })

  it('renders generated branding in a clean Laravel application fixture', (): void => {
    const fixture: string = readFileSync(join(process.cwd(), 'src/__tests__/fixtures/clean-filament-app-runner.php'), 'utf8')
    const settings: PanelBrandingSettings = {
      ...createDefaultPanelBrandingSettings(),
       appName: 'Clean Consumer', contentWidth: '5xl', sidebar: 'fully-collapsible', topNavigation: false, topbar: false,
      lightLogo: 'clean-light.svg', darkLogo: 'clean-dark.svg', favicon: 'clean-favicon.svg',
       explicitSettings: ['appName', 'lightLogo', 'darkLogo', 'favicon', 'contentWidth', 'sidebar', 'topNavigation', 'topbar'],
    }
    const exported: string = exportPanelProviderBrandingPhp(settings)
    expect(exported).toContain("->brandName('Clean Consumer')")
    expect(exported).toContain('->brandLogo(asset(\'images/branding/clean-light.svg\'))')
    expect(exported).toContain('->maxContentWidth(Width::FiveExtraLarge)')
    expect(exported).toContain('->sidebarFullyCollapsibleOnDesktop(true)')
       expect(exported).toContain('->topNavigation(false)')
       expect(exported).toContain('->topbar(false)')
    const generatedMethods: string = exported.split('\n').filter((line: string): boolean => line.startsWith('->')).join('\n')
    const generatedHeader: string = exported.split('\n').filter((line: string): boolean => !line.startsWith('->')).join('\n')
    const directory: string = mkdtempSync(join(tmpdir(), 'ftb-clean-filament-'))
    try {
      const runFixture: (methods: string, header: string, expected: string) => void = (methods: string, header: string, expected: string): void => {
        const runner: string = join(directory, `${expected}.php`)
        writeFileSync(runner, fixture.replace('/* GENERATED_EXPORT_HEADER */', header).replace('__VENDOR_AUTOLOAD__', join(process.cwd(), '../demo/vendor/autoload.php')).replace('/* GENERATED_EXPORT_INSERTION_POINT */', methods))
        const output: string = execFileSync('php', [runner], { cwd: directory, encoding: 'utf8' })
        expect(output).toContain(expected === 'explicit-false' ? 'sidebar-link' : 'fi-topbar-nav-groups')
      }
      runFixture(generatedMethods, generatedHeader, 'explicit-false')
      const inheritedSettings: PanelBrandingSettings = { ...settings, topNavigation: null, explicitSettings: settings.explicitSettings.filter((setting: string): boolean => setting !== 'topNavigation') }
      const inheritedExport: string = exportPanelProviderBrandingPhp(inheritedSettings)
      expect(inheritedExport).not.toContain('topNavigation(')
       runFixture(inheritedExport.split('\n').filter((line: string): boolean => line.startsWith('->')).join('\n'), inheritedExport.split('\n').filter((line: string): boolean => !line.startsWith('->')).join('\n'), 'explicit-false')
    } finally {
      rmSync(directory, { recursive: true, force: true })
    }
  })
})
