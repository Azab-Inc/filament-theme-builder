import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'

export const approvedInventoryCount = 132 + 2
export const approvedInventorySource = 'docs/superpowers/specs/2026-11-18-filament-component-variant-coverage-design.md'
export const approvedInventoryIds = Object.freeze([...readFileSync(resolve(new URL('..', import.meta.url).pathname, approvedInventorySource), 'utf8').split('## Variant model')[0].split('\n').map((line) => /^\| `([^`]+)` \|/.exec(line)?.[1]).filter((id) => typeof id === 'string' && id.includes('.')), 'navigation.profile', 'page.nested-resource'])
export const manifestSchema = 'filament-visual-coverage'
const NOT_APPLICABLE_EVIDENCE_PATTERN = /^not applicable\s*[:—-]\s+\S/i
const VALID_STATUSES = ['supported', 'partial', 'missing', 'not-applicable']
const MANIFEST_SCHEMA_LINE_PATTERN = /^\s*-\s+Manifest schema:\s*`([^`]+)`\s*$/

export function validateManifestSchema(markdown) {
  const schemas = markdown.split(/\r?\n/).map((line) => MANIFEST_SCHEMA_LINE_PATTERN.exec(line)?.[1]).filter((schema) => schema !== undefined)
  const issues = []
  if (schemas.length === 0) issues.push('missing manifest schema metadata')
  else if (schemas.length > 1) issues.push('duplicate manifest schema metadata')
  else if (schemas[0] !== manifestSchema) issues.push(`unsupported manifest schema: ${schemas[0]}`)
  return { ok: issues.length === 0, issues }
}

export function parseCoverageEntries(markdown) {
  return markdown.split('## Historical demo-panel coverage record')[0].split('\n').filter((line) => /^\| `[^`]+` \|/.test(line)).map((line) => {
    const columns = line.split('|').map((column) => column.trim())
    return { id: columns[1]?.replace(/^`|`$/g, ''), family: columns[2], status: columns[3], registry: columns[4], showcase: columns[5], evidence: columns[6] }
  })
}

export function validateProductionReadiness(entries, approvedIds = approvedInventoryIds) {
  const issues = []
  const ids = entries.map(({ id }) => id)
  if (approvedIds.length !== approvedInventoryCount) issues.push('approved inventory count is not pinned to 132+2')
  if (entries.length !== approvedInventoryCount) issues.push(`inventory must contain exactly ${approvedInventoryCount} entries`)
  if (new Set(ids).size !== ids.length) issues.push('inventory contains duplicate IDs')
  if (new Set(approvedIds).size !== approvedIds.length) issues.push('approved inventory contains duplicate IDs')
  const approved = new Set(approvedIds)
  for (const id of ids) if (!approved.has(id)) issues.push(`inventory contains substituted ID: ${id}`)
  for (const id of approved) if (!ids.includes(id)) issues.push(`inventory is missing approved ID: ${id}`)
  for (const entry of entries) {
    if (entry.status === 'supported') {
      if (!entry.registry || entry.registry === 'none') issues.push(`entry ${entry.id} has no registry reference`)
      if (!entry.evidence || /unverified|missing|selector-only/i.test(entry.evidence) || !/verified|passed|evidence/i.test(entry.evidence)) issues.push(`entry ${entry.id} lacks independent verified evidence`)
    } else if (entry.status === 'not-applicable') {
      if (!entry.evidence || !NOT_APPLICABLE_EVIDENCE_PATTERN.test(entry.evidence)) issues.push(`entry ${entry.id} lacks an explicit non-applicable justification`)
    } else {
      issues.push(`entry ${entry.id} is not supported or not applicable`)
    }
  }
  return { ok: issues.length === 0, issues, count: entries.length, approvedInventoryCount, source: approvedInventorySource }
}

export function validateSynchronizedInventory(entries, approvedIds = approvedInventoryIds) {
  const issues = []
  const ids = entries.map(({ id }) => id)
  if (approvedIds.length !== approvedInventoryCount) issues.push('approved inventory count is not pinned to 132+2')
  if (entries.length !== approvedInventoryCount) issues.push(`inventory must contain exactly ${approvedInventoryCount} entries`)
  if (new Set(ids).size !== ids.length) issues.push('inventory contains duplicate IDs')
  if (new Set(approvedIds).size !== approvedIds.length) issues.push('approved inventory contains duplicate IDs')
  const approved = new Set(approvedIds)
  for (const id of ids) if (!approved.has(id)) issues.push(`inventory contains substituted ID: ${id}`)
  for (const id of approved) if (!ids.includes(id)) issues.push(`inventory is missing approved ID: ${id}`)
  for (const entry of entries) {
    if (!VALID_STATUSES.includes(entry.status)) issues.push(`entry ${entry.id} has an invalid status`)
    if (['partial','supported'].includes(entry.status) && (!entry.registry?.trim() || entry.registry.trim() === 'none')) issues.push(`entry ${entry.id} has no registry reference`)
    if (entry.status === 'supported' && (/unverified|missing|selector-only/i.test(entry.evidence) || !/verified|passed|evidence/i.test(entry.evidence))) issues.push(`entry ${entry.id} lacks independent verified evidence`)
    if (!entry.evidence?.trim()) issues.push(`entry ${entry.id} has no evidence`)
    else if (entry.status === 'not-applicable' && !NOT_APPLICABLE_EVIDENCE_PATTERN.test(entry.evidence)) issues.push(`entry ${entry.id} lacks an explicit non-applicable justification`)
  }
  return { ok: issues.length === 0, issues, count: entries.length, approvedInventoryCount, source: approvedInventorySource }
}

export function checkCoverageFiles({ root = resolve(new URL('..', import.meta.url).pathname), canonical = 'COVERAGE.md', generated = 'builder/src/registry/coverage-manifest.md' } = {}) {
  const canonicalText = readFileSync(resolve(root, canonical), 'utf8')
  const generatedText = readFileSync(resolve(root, generated), 'utf8')
  if (canonicalText !== generatedText) return { ok: false, issues: ['generated coverage manifest is out of sync'] }
  const schema = validateManifestSchema(canonicalText)
  const entries = parseCoverageEntries(canonicalText)
  const synchronized = validateSynchronizedInventory(entries)
  const readiness = validateProductionReadiness(entries)
  const checkpoint = JSON.parse(readFileSync(new URL('../builder/src/registry/coverage-checkpoint.json', import.meta.url)))
  for (const entry of entries) {
    const proof = checkpoint.supported[entry.id] ?? checkpoint.aliases[entry.id]
    if (!proof && !['supported','not-applicable'].includes(entry.status)) continue
    const expected = checkpoint.supported[entry.id] ? 'supported' : 'not-applicable'
    if (!proof || entry.status !== expected || entry.registry !== `\`${proof.owner}\`` || !proof.projection || !entry.showcase?.includes(`\`${proof.fixture}\``) || !proof.assertion || !/^e2e\/[\w-]+\.spec\.ts$/.test(proof.spec) || !readFileSync(new URL('../'+proof.spec,import.meta.url),'utf8').includes(`test('${proof.assertion}'`)) {
      synchronized.issues.push(`entry ${entry.id} lacks a matching coverage checkpoint`)
    }
  }
  synchronized.ok = !synchronized.issues.length
  return { ...synchronized, ok: schema.ok && synchronized.ok, issues: [...schema.issues, ...synchronized.issues], productionReady: readiness.ok, readinessIssues: readiness.issues }
}

export function checkStagedCoverageParity({ root = resolve(new URL('..', import.meta.url).pathname), canonical = 'COVERAGE.md', generated = 'builder/src/registry/coverage-manifest.md', stagedPaths = [] } = {}) {
  if (!stagedPaths.includes(canonical) && !stagedPaths.includes(generated)) return { ok: true, skipped: true, issues: [] }
  let canonicalText
  let generatedText
  try {
    canonicalText = execFileSync('git', ['show', `:${canonical}`], { cwd: root, encoding: 'utf8' })
    generatedText = execFileSync('git', ['show', `:${generated}`], { cwd: root, encoding: 'utf8' })
  } catch { return { ok: false, skipped: false, issues: ['both coverage Markdown files must be staged before commit'] } }
  return canonicalText === generatedText ? { ok: true, skipped: false, issues: [] } : { ok: false, skipped: false, issues: ['staged coverage Markdown files are out of sync'] }
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname)) {
  try {
    const result = checkCoverageFiles()
    const flags = process.argv.slice(2)
    const target = flags.includes('--target') ? flags[flags.indexOf('--target') + 1] : null
    const entries = parseCoverageEntries(readFileSync(new URL('../COVERAGE.md', import.meta.url), 'utf8')).filter(row => target === null || row.id === target)
    if (!entries.length) throw new Error('Unknown or missing coverage target')
    const counts = {}
    for (const { family, status } of entries) {
      const row = counts[family] ??= { missing: 0, partial: 0, supported: 0, 'not-applicable': 0 }
      if (Object.hasOwn(row, status)) row[status]++
    }
    const reasons = {}
    const issues = (result.readinessIssues ?? []).filter(issue => target === null || issue.startsWith(`entry ${target} `))
    for (const issue of issues) {
      const reason = issue.replace(/^entry \S+ /, '')
      reasons[reason] = (reasons[reason] ?? 0) + 1
    }
    const { readinessIssues, ...summary } = result
    if (flags.includes('--json')) console.log(JSON.stringify({ ...result, entries, counts, reasons, readinessIssues: issues }))
    else {
      console.log(JSON.stringify({ ...summary, counts, reasons, ...(target ? { entries } : {}) }))
      if (flags.includes('--verbose')) for (const issue of issues) console.log(issue)
    }
    process.exitCode = result.ok ? 0 : 1
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error))
    process.exitCode = 1
  }
}
