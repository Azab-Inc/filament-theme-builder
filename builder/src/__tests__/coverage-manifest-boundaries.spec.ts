import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

const sourceRoot: string = resolve(process.cwd(), 'src')

describe('coverage manifest single-declaration boundaries', (): void => {
  it('keeps every coverage type in its own model file and constants outside models', (): void => {
    const modelFiles: ReadonlyArray<{ file: string; declaration: string }> = [
      { file: 'models/coverage-family.model.ts', declaration: 'CoverageFamily' },
      { file: 'models/coverage-status.model.ts', declaration: 'CoverageStatus' },
      { file: 'models/coverage-manifest-entry.model.ts', declaration: 'CoverageManifestEntry' },
      { file: 'models/coverage-manifest.model.ts', declaration: 'CoverageManifest' },
      { file: 'models/coverage-manifest-counts.model.ts', declaration: 'CoverageManifestCounts' },
      { file: 'models/coverage-manifest-gate.model.ts', declaration: 'CoverageManifestGate' },
      { file: 'models/coverage-readiness.model.ts', declaration: 'CoverageReadiness' },
      { file: 'models/coverage-manifest-result.model.ts', declaration: 'CoverageManifestResult' },
      { file: 'models/coverage-manifest-parsed-metadata.model.ts', declaration: 'CoverageManifestParsedMetadata' },
    ]
    for (const { file, declaration } of modelFiles) {
      const source: string = readFileSync(resolve(sourceRoot, file), 'utf8')
      const declarations: string[] = [...source.matchAll(/export\s+(?:type|interface|enum|class)\s+(\w+)/g)].map((match: RegExpMatchArray): string => match[1] ?? '')
      expect(declarations, file).toEqual([declaration])
    }

    const model: string = readFileSync(resolve(sourceRoot, 'models/coverage-manifest.model.ts'), 'utf8')
    expect(model).not.toMatch(/COVERAGE_(?:FAMILIES|STATUSES)/)
    const catalog: string = readFileSync(resolve(sourceRoot, 'registry/coverage-manifest-catalog.ts'), 'utf8')
    expect(catalog).toContain('COVERAGE_FAMILIES')
    expect(catalog).toContain('COVERAGE_STATUSES')
  })

  it('keeps the parser metadata type out of the parser module', (): void => {
    const parser: string = readFileSync(resolve(sourceRoot, 'utils/coverage-manifest.ts'), 'utf8')
    expect(parser).not.toMatch(/type\s+(?:CoverageManifestParsedMetadata|ParsedMetadata)\b/)
  })
})
