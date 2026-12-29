import { appendFileSync, mkdirSync, existsSync, statSync } from 'node:fs'
import { dirname } from 'node:path'
import { createActualAiGuard } from './actual-ai-task-guard.mjs'
import { findSemanticRead } from './actual-ai-semantic-read.mjs'
import { findCssExportRead } from './actual-ai-css-export-read.mjs'
import { findHandoffExportRead } from './actual-ai-handoff-export-read.mjs'
import { clientMetadata } from './actual-ai-metadata.mjs'

export function parseActualAiToolResult(raw) {
  const text = typeof raw === 'string' ? raw : JSON.stringify(raw ?? '')
  const parsed = parseJson(raw)
  const contrastRead = findContrastRead(parsed)
  const coverageRead = findCoverageRead(parsed)
  const semanticRead = findSemanticRead(parsed)
  const cssExportRead = findCssExportRead(parsed)
  const handoffExportRead = findHandoffExportRead(parsed)
  return {
    status: text.match(/\\?"status\\?"\s*:\s*\\?"([a-z_-]+)\\?"/)?.[1],
    operationId: text.match(/\\?"operation_id\\?"\s*:\s*\\?"([a-f0-9]{64})\\?"/)?.[1],
    pairingId: text.match(/\\?"pairing_id\\?"\s*:\s*\\?"([a-f0-9]{64}|[A-Za-z0-9_-]{1,120})\\?"/)?.[1],
    ...(text.match(/\\?"(?:error_category|errorCategory)\\?"\s*:\s*\\?"([a-z_-]+)\\?"/)?.[1] ? { errorCategory: text.match(/\\?"(?:error_category|errorCategory)\\?"\s*:\s*\\?"([a-z_-]+)\\?"/)?.[1] } : {}),
    mutationResult: safeMutationResult(findMutationResult(parsed)),
    ...(contrastRead ? { contrastRead } : {}),
    ...(coverageRead ? { coverageRead } : {}),
    ...(semanticRead ? { semanticRead } : {}),
    ...(cssExportRead ? { cssExportRead } : {}),
    ...(handoffExportRead ? { handoffExportRead } : {}),
  }
}

function parseJson(raw) {
  if (raw && typeof raw === 'object') return raw
  if (typeof raw !== 'string') return undefined
  try { return JSON.parse(raw) } catch { return undefined }
}

function findMutationResult(value) {
  if (Array.isArray(value)) {
    for (const entry of value) { const result = findMutationResult(entry); if (result) return result }
    return undefined
  }
  if (!value || typeof value !== 'object') return undefined
  if (value.mutation_result && typeof value.mutation_result === 'object') return value.mutation_result
  for (const entry of Object.values(value)) { const result = findMutationResult(entry); if (result) return result }
  return undefined
}

function findContrastRead(value, depth = 0) {
  if (depth > 8) return undefined
  if (typeof value === 'string') {
    if (value.length > 1_500_000) return undefined
    const parsed = parseJson(value)
    return parsed !== undefined && parsed !== value ? findContrastRead(parsed, depth + 1) : undefined
  }
  if (Array.isArray(value)) {
    for (const entry of value) { const result = findContrastRead(entry, depth + 1); if (result) return result }
    return undefined
  }
  if (!value || typeof value !== 'object') return undefined
  if (value.read && typeof value.read === 'object') {
    const summary = summarizeContrastRead(value.read)
    if (summary) return summary
  }
  for (const entry of Object.values(value)) { const result = findContrastRead(entry, depth + 1); if (result) return result }
  return undefined
}

function summarizeContrastRead(read) {
  if (!read || typeof read !== 'object' || !read.contrast || typeof read.contrast !== 'object') return undefined
  const contrast = read.contrast
  if (!Array.isArray(contrast.pairs)) return undefined
  const pairs = contrast.pairs.slice(0, 64).filter((pair) => pair && typeof pair === 'object')
  const statusCounts = { 'meets-guidance': 0, 'below-guidance': 0, exempt: 0, 'cannot-evaluate': 0 }
  for (const pair of pairs) if (typeof pair.status === 'string' && pair.status in statusCounts) statusCounts[pair.status] += 1
  const disabledPairs = pairs.filter((pair) => pair.foreground && typeof pair.foreground === 'object' && pair.foreground.name === 'disabled')
  const evaluatedPairs = pairs.filter((pair) => !(pair.foreground && typeof pair.foreground === 'object' && pair.foreground.name === 'disabled'))
  const notice = typeof contrast.notice === 'string' ? contrast.notice : ''
  const requirement = contrast.requirement && typeof contrast.requirement === 'object' ? contrast.requirement : {}
  return {
    mode: typeof read.mode === 'string' ? read.mode : undefined,
    provenance: typeof read.provenance === 'string' ? read.provenance : undefined,
    effectiveNull: read.effective === null,
    contrast: {
      mode: typeof contrast.mode === 'string' ? contrast.mode : undefined,
      pairCount: pairs.length,
      statusCounts,
      evaluatedCount: evaluatedPairs.length,
      evaluatedHaveRatio: evaluatedPairs.length > 0 && evaluatedPairs.every((pair) => typeof pair.ratio === 'number' && Number.isFinite(pair.ratio)),
      disabledCount: disabledPairs.length,
      disabledAllExempt: disabledPairs.length > 0 && disabledPairs.every((pair) => pair.status === 'exempt'),
      requirement: {
        standard: typeof requirement.standard === 'string' ? requirement.standard : undefined,
        minimumRatio: typeof requirement.minimumRatio === 'number' ? requirement.minimumRatio : undefined,
      },
      notice: {
        noCertification: notice.includes('does not certify the whole theme as accessible'),
        disabledExemption: notice.includes('Disabled text rows are informational and exempt from normative AA failure guidance'),
        exclusions: notice.includes('semantic controls, raw overrides, custom CSS, and rendered states are excluded'),
      },
    },
  }
}

function findCoverageRead(value, depth = 0) {
  if (depth > 8) return undefined
  if (typeof value === 'string') {
    if (value.length > 1_500_000) return undefined
    const parsed = parseJson(value)
    return parsed !== undefined && parsed !== value ? findCoverageRead(parsed, depth + 1) : undefined
  }
  if (Array.isArray(value)) {
    for (const entry of value) { const result = findCoverageRead(entry, depth + 1); if (result) return result }
    return undefined
  }
  if (!value || typeof value !== 'object') return undefined
  if (value.read && typeof value.read === 'object') {
    const summary = summarizeCoverageRead(value.read)
    if (summary) return summary
  }
  for (const entry of Object.values(value)) { const result = findCoverageRead(entry, depth + 1); if (result) return result }
  return undefined
}

function summarizeCoverageRead(read) {
  if (!read || typeof read !== 'object' || !read.coverage || typeof read.coverage !== 'object') return undefined
  const coverage = read.coverage
  const manifest = coverage.manifest
  if (!manifest || typeof manifest !== 'object' || !Array.isArray(manifest.entries)) return undefined
  const entries = manifest.entries.slice(0, 256).filter((entry) => entry && typeof entry === 'object')
  const ids = entries.map((entry) => typeof entry.id === 'string' ? entry.id : '').filter(Boolean)
  const counts = coverage.counts && typeof coverage.counts === 'object' ? coverage.counts : {}
  const gate = coverage.gate && typeof coverage.gate === 'object' ? coverage.gate : {}
  const target = read.target && typeof read.target === 'object' ? read.target : {}
  const finiteNumber = (value) => typeof value === 'number' && Number.isFinite(value) ? value : undefined
  return {
    targetKind: typeof target.kind === 'string' ? target.kind : undefined,
    mode: typeof read.mode === 'string' ? read.mode : undefined,
    provenance: typeof read.provenance === 'string' ? read.provenance : undefined,
    effectiveNull: read.effective === null,
    schema: typeof manifest.schema === 'string' ? manifest.schema : undefined,
    minimumSupportedFilament: typeof manifest.minimumSupportedFilament === 'string' ? manifest.minimumSupportedFilament : undefined,
    latestTestedFilament: typeof manifest.latestTestedFilament === 'string' ? manifest.latestTestedFilament : undefined,
    entryCount: manifest.entries.length,
    uniqueEntryCount: new Set(ids).size,
    counts: {
      total: finiteNumber(counts.total),
      supported: finiteNumber(counts.supported),
      partial: finiteNumber(counts.partial),
      missing: finiteNumber(counts.missing),
      notApplicable: finiteNumber(counts.notApplicable),
    },
    gate: {
      objectiveReady: typeof gate.objectiveReady === 'boolean' ? gate.objectiveReady : undefined,
      blockingCount: finiteNumber(gate.blockingCount),
      blockingIdCount: Array.isArray(gate.blockingIds) ? gate.blockingIds.length : undefined,
    },
  }
}

function safeMutationResult(result) {
  if (!result || typeof result !== 'object') return undefined
  const applied = Array.isArray(result.applied) ? result.applied.filter((value) => typeof value === 'string').slice(0, 256) : []
  const skipped = Array.isArray(result.skipped) ? result.skipped.filter((value) => value && typeof value === 'object').slice(0, 256).map((value) => ({ identity: typeof value.identity === 'string' ? value.identity : '', reason: typeof value.reason === 'string' ? value.reason : '' })) : []
  const effectiveDiff = Array.isArray(result.effectiveDiff) ? result.effectiveDiff.filter((value) => value && typeof value === 'object').slice(0, 256).map((value) => ({ identity: typeof value.identity === 'string' ? value.identity : '', before: value.before ?? null, after: value.after ?? null })) : []
  return { ok: typeof result.ok === 'boolean' ? result.ok : undefined, persisted: typeof result.persisted === 'boolean' ? result.persisted : undefined, previewStatus: typeof result.previewStatus === 'string' ? result.previewStatus : undefined, observed: typeof result.observed === 'boolean' ? result.observed : undefined, applied, skipped, effectiveDiff }
}

export function safeToolArgs(args) {
  if (!args || typeof args !== 'object') return undefined
  const allowed = ['action', 'target', 'value', 'mode', 'theme_id', 'revision', 'operation_id', 'changes', 'format', 'strategy', 'syntax']
  const result = {}
  for (const key of allowed) {
    if (!(key in args)) continue
    if (key === 'changes' && Array.isArray(args[key])) result[key] = safeChanges(args[key])
    else if (key === 'target' && args[key] && typeof args[key] === 'object') result[key] = safeTarget(args[key])
    else if (typeof args[key] === 'string' || typeof args[key] === 'number' || typeof args[key] === 'boolean') result[key] = typeof args[key] === 'string' ? sanitizeDiagnostic(args[key]) : args[key]
  }
  return result
}

function safeTarget(target) {
  const kind = typeof target.kind === 'string' ? target.kind : 'unknown'
  const fields = {
    foundation: ['kind', 'path'], 'palette-base': ['kind', 'name'], 'palette-shade': ['kind', 'name', 'shade'],
    'user-color': ['kind', 'name'], 'user-palette-base': ['kind', 'name'], 'user-palette-shade': ['kind', 'name', 'shade'],
    raw: ['kind', 'selector', 'property'], semantic: ['kind', 'targetId', 'controlId', 'scope', 'componentId', 'variantId', 'stateId'],
    'semantic-border': ['kind', 'targetId', 'edge', 'property', 'scope', 'componentId', 'variantId', 'stateId'], values: ['kind', 'changes'],
  }[kind] ?? ['kind']
  const safe = {}
  for (const field of fields) {
    if (!(field in target)) continue
    if (field === 'changes' && Array.isArray(target[field])) safe[field] = safeChanges(target[field])
    else if (typeof target[field] === 'string' || typeof target[field] === 'number') safe[field] = sanitizeDiagnostic(target[field])
  }
  return safe
}

function safeChanges(changes) {
  return changes.slice(0, 256).map((change) => {
    if (!change || typeof change !== 'object') return { identity: '', value: null }
    return { identity: typeof change.identity === 'string' ? sanitizeDiagnostic(change.identity) : '', value: safeDiagnosticValue(change.value) }
  })
}

function safeDiagnosticValue(value, depth = 0) {
  if (depth >= 4) return '[omitted:depth]'
  if (value === null || typeof value === 'boolean' || typeof value === 'number') return value ?? null
  if (typeof value === 'string') return sanitizeDiagnostic(value)
  if (Array.isArray(value)) return value.slice(0, 64).map((entry) => safeDiagnosticValue(entry, depth + 1))
  if (typeof value === 'object') return Object.fromEntries(Object.entries(value).slice(0, 64).map(([key, entry]) => [sanitizeDiagnostic(key), /^(?:token|secret|password|credential|authorization|cookie|csrf|session|pairing|tab[-_]?key)$/i.test(key) ? '[redacted]' : safeDiagnosticValue(entry, depth + 1)]))
  return null
}

function sanitizeDiagnostic(value) {
  return typeof value === 'string' ? value.replace(/(?:pairing[_-]?id|tab[_-]?key|authorization|token|sessionid)\s*[:=]\s*[^\s,;]+/gi, '[redacted]').slice(0, 240) : value
}

export default async function actualAiPlugin() {
  const metadata = clientMetadata(process.env.FTB_ACTUAL_AI_PHASE_PATH)
  const guard = await createActualAiGuard()()
  const emit = (event) => {
    const path = process.env.FTB_ACTUAL_AI_PHASE_PATH
    if (!path) return
    mkdirSync(dirname(path), { recursive: true })
    if (existsSync(path) && statSync(path).size > 65_536) throw new Error('phase_log_limit')
    appendFileSync(path, `${JSON.stringify(event)}\n`, { mode: 0o600 })
  }
  return {
    event: async ({ event }) => {
      if (event.type === 'message.updated') metadata.message(event.properties?.info)
      if (event.type === 'session.error') {
        const code = event.properties?.error?.data?.statusCode
        emit({ phase: 'provider_error', category: code === 429 ? 'quota' : [401, 403].includes(code) ? 'authentication' : 'client_error' })
      }
    },
    'tool.execute.before': async (input, output) => {
      metadata.tool(input.tool)
      await guard['tool.execute.before'](input, output)
      if (input.tool === 'task') emit({ phase: 'dispatch', agent: output.args?.subagent_type })
      if (typeof input.tool === 'string' && input.tool.startsWith('filament-theme-builder_')) emit({ phase: 'tool_call', tool: input.tool, sessionId: typeof input.sessionID === 'string' ? input.sessionID : undefined, callId: typeof input.callID === 'string' ? input.callID : undefined, args: safeToolArgs(output.args) })
    },
    'tool.execute.after': async (input, output) => {
      const tool = input.tool ?? ''
      if (!tool.startsWith('filament-theme-builder_')) return
      const result = parseActualAiToolResult(output)
      emit({ phase: 'tool', tool, sessionId: typeof input.sessionID === 'string' ? input.sessionID : undefined, callId: typeof input.callID === 'string' ? input.callID : undefined, ...result })
    },
  }
}
