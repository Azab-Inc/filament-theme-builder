import { pathToFileURL } from 'node:url'
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { globSync } from 'node:fs'
import { browserCommands } from './verification-checkpoint.mjs'
import { changedE2eSpecFiles, isE2eSpec } from './changed-e2e-specs.mjs'
import { actualAiSpecRegistry } from './actual-ai-task-guard.mjs'

export function validateFilteredCommands(commands = browserCommands()) {
  const cli = createRequire(import.meta.url).resolve('@playwright/test/cli')
  for (const { id, args, env } of commands) {
    const index = args.findIndex(arg => arg === '--grep' || arg === '--grep-invert')
    if (index < 0) continue
    const pattern = args[index + 1]
    for (const spec of browserCommandSpecFiles([{ args }])) {
      const result = spawnSync(process.execPath, [cli, 'test', spec, '--list', args[index], pattern, '--reporter=list'], {
        env: { ...process.env, ...env, COMPOSE_E2E: '1' }, timeout: 30000, encoding: 'utf8',
      })
      if (result.status !== 0 || !/Total: [1-9]\d* test/.test(result.stdout)) {
        throw new Error(`${id}: ${spec} failed discovery for --grep ${pattern}: ${result.error?.message ?? result.stderr?.slice(0, 400)}`)
      }
    }
  }
}

export function browserCommandSpecFiles(commands = browserCommands()) {
  return new Set(commands.flatMap(({ args }) => args).filter((arg) => typeof arg === 'string' && isE2eSpec(arg)))
}

export function findUnwiredSpecs({ specs, commands = browserCommands() }) {
  const referenced = browserCommandSpecFiles(commands)
  return [...new Set(specs)].filter((spec) => isE2eSpec(spec) && !referenced.has(spec)).sort()
}

export function checkE2eWiring({ specs = changedE2eSpecFiles(), allActualAiSpecs, commands = browserCommands() } = {}) {
  const missing = findUnwiredSpecs({ specs, commands })
  const actualAiSpecs = [...new Set((allActualAiSpecs ?? []).filter((spec) => spec.endsWith('-actual-ai.spec.ts')))].sort()
  const registryEntries = Object.entries(actualAiSpecRegistry)
  const duplicateScenarioIds = registryEntries.map(([, scenarioId]) => scenarioId).filter((scenarioId, index, values) => values.indexOf(scenarioId) !== index)
  const unknownActualAiSpecs = actualAiSpecs.filter((spec) => !(spec in actualAiSpecRegistry))
  const actualAiWiringErrors = [...new Set([...duplicateScenarioIds.map((id) => `duplicate scenario: ${id}`), ...unknownActualAiSpecs.map((spec) => `unknown actual-AI spec: ${spec}`)])]
  return { ok: missing.length === 0 && actualAiWiringErrors.length === 0, changed: [...new Set(specs)].sort(), missing, ...(actualAiSpecs.length > 0 || actualAiWiringErrors.length > 0 ? { actualAiSpecs, actualAiWiringErrors } : {}), reason: missing.length === 0 && actualAiWiringErrors.length === 0 ? 'ok' : missing.length > 0 ? 'unwired_e2e_specs' : 'actual_ai_registry_invalid' }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = checkE2eWiring({ allActualAiSpecs: globSync('e2e/**/*-actual-ai.spec.ts') })
  if (result.ok) {
    validateFilteredCommands()
    console.log(`E2E wiring check passed: ${result.changed.length} changed/new spec file(s) and ${(result.actualAiSpecs ?? []).length} actual-AI spec(s) are wired.`)
  } else {
    console.error('E2E wiring check failed: changed/new spec files are missing from browserCommands() in scripts/verification-checkpoint.mjs.')
    for (const spec of result.missing) console.error(`- ${spec}`)
    for (const error of result.actualAiWiringErrors ?? []) console.error(`- ${error}`)
    process.exitCode = 1
  }
}
