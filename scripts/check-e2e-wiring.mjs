import { pathToFileURL } from 'node:url'
import { browserCommands } from './verification-checkpoint.mjs'
import { changedE2eSpecFiles, isE2eSpec } from './changed-e2e-specs.mjs'

export function browserCommandSpecFiles(commands = browserCommands()) {
  return new Set(commands.flatMap(({ args }) => args).filter((arg) => typeof arg === 'string' && isE2eSpec(arg)))
}

export function findUnwiredSpecs({ specs, commands = browserCommands() }) {
  const referenced = browserCommandSpecFiles(commands)
  return [...new Set(specs)].filter((spec) => isE2eSpec(spec) && !referenced.has(spec)).sort()
}

export function checkE2eWiring({ specs = changedE2eSpecFiles(), commands = browserCommands() } = {}) {
  const missing = findUnwiredSpecs({ specs, commands })
  return { ok: missing.length === 0, changed: [...new Set(specs)].sort(), missing, reason: missing.length === 0 ? 'ok' : 'unwired_e2e_specs' }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = checkE2eWiring()
  if (result.ok) {
    console.log(`E2E wiring check passed: ${result.changed.length} changed/new spec file(s) are referenced by browserCommands().`)
  } else {
    console.error('E2E wiring check failed: changed/new spec files are missing from browserCommands() in scripts/verification-checkpoint.mjs.')
    for (const spec of result.missing) console.error(`- ${spec}`)
    process.exitCode = 1
  }
}
