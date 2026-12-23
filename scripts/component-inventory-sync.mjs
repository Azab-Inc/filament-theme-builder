import { readFileSync, writeFileSync, existsSync, lstatSync } from 'node:fs'
import { relative, resolve } from 'node:path'
import { execFileSync } from 'node:child_process'

const root = process.cwd()
const source = 'docs/superpowers/specs/2026-11-18-filament-component-variant-coverage-design.md'
const destination = resolve(root, 'builder/src/registry/component-inventory.json')
const staged = process.argv.includes('--staged')
const checking = staged || process.argv.includes('--check')
function load(path) {
  if (!staged) {
    if (!lstatSync(path).isFile()) throw new Error(`Not a regular inventory input: ${path}`)
    return readFileSync(path, 'utf8')
  }
  const name = relative(root, path).replaceAll('\\', '/')
  if (!/^100(?:644|755) /.test(execFileSync('git', ['ls-files', '-s', '--', name], { encoding: 'utf8' }))) throw new Error(`Missing or unsafe staged inventory input: ${name}`)
  return execFileSync('git', ['show', `:${name}`], { encoding: 'utf8' })
}
const markdown = load(resolve(root, source))
const inventory = markdown.split('## Inventory')[1]?.split('## Variant model')[0] ?? ''
const rows = [...inventory.matchAll(/^\| `([^`]+)` \| (.+) \|$/gm)].map((match) => {
  const cells = match[2].split(' | ')
  const id = match[1]
  const canvas = ['dashboard.chart.series', 'dashboard.chart.axes', 'dashboard.chart.legend'].includes(id)
  return {
    id,
    declaredRoots: cells[0],
    variantAxes: cells[1],
    declaredStates: cells[2].split(',').map((state) => state.trim()),
    mechanism: canvas ? ['renderer'] : id === 'dashboard.chart' ? ['css', 'css-variable', 'renderer', 'runtime-config'] : ['dashboard.chart.tooltip', 'dashboard.stats.sparkline'].includes(id) ? ['css', 'css-variable'] : ['css'],
    source,
  }
})
if (rows.length !== 132 || new Set(rows.map(({ id }) => id)).size !== 132) throw new Error('Expected the approved 132-ID component inventory')
const output = `${JSON.stringify(rows, null, 2)}\n`
const variants = load(resolve(root, 'builder/src/registry/filament-component-variants.json'))
const previewVariants = resolve(root, 'demo/resources/theme-registry/filament-component-variants.json')
const charts = load(resolve(root, 'builder/src/registry/filament-chart-controls.json'))
const previewCharts = resolve(root, 'demo/resources/theme-registry/filament-chart-controls.json')
const chartVariants = load(resolve(root, 'builder/src/registry/filament-chart-variants.json'))
const previewChartVariants = resolve(root, 'demo/resources/theme-registry/filament-chart-variants.json')
const chartFixtures = load(resolve(root, 'builder/src/registry/filament-chart-fixtures.json'))
const previewChartFixtures = resolve(root, 'demo/resources/theme-registry/filament-chart-fixtures.json')
if (checking) {
  if (load(destination) !== output) throw new Error('Component inventory drift; run npm run inventory:sync')
  if (load(previewVariants) !== variants) throw new Error('Preview variant catalog drift; run npm run inventory:sync')
  if (load(previewCharts) !== charts) throw new Error('Preview chart catalog drift; run npm run inventory:sync')
  if (load(previewChartVariants) !== chartVariants) throw new Error('Preview chart variant catalog drift; run npm run inventory:sync')
  if (load(previewChartFixtures) !== chartFixtures) throw new Error('Preview chart fixture catalog drift; run npm run inventory:sync')
} else {
  for (const file of [destination, previewVariants, previewCharts, previewChartVariants, previewChartFixtures]) if (existsSync(file) && !lstatSync(file).isFile()) throw new Error(`Unsafe inventory destination: ${file}`)
  writeFileSync(destination, output)
  writeFileSync(previewVariants, variants)
  writeFileSync(previewCharts, charts)
  writeFileSync(previewChartVariants, chartVariants)
  writeFileSync(previewChartFixtures, chartFixtures)
}
console.log(`Component inventory: ${rows.length} targets (${checking ? 'checked' : 'generated'})`)
