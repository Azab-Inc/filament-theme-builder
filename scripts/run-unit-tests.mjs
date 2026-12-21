import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { unitTestTimeoutMs } from './root-contracts.mjs'

export const unitTestArgs = ['--prefix', 'builder', 'run', 'test:unit', '--', '--run', `--testTimeout=${unitTestTimeoutMs}`, `--hookTimeout=${unitTestTimeoutMs}`]

export function resolveVitestSelection(paths, fileExists = existsSync) {
  if (paths.length === 0) return []
  const resolved = paths.map((path) => ({ path, absolute: resolve(process.cwd(), path) }))
  const missing = resolved.filter(({ absolute }) => !fileExists(absolute)).map(({ path }) => path)
  if (missing.length > 0) throw new Error(`Vitest selection contains missing paths: ${missing.join(', ')}`)
  return paths
}

export function unitTestArgsForPaths(paths, fileExists = existsSync) {
  const selected = resolveVitestSelection(paths, fileExists)
  return [...unitTestArgs, ...selected.map((path) => path.replace(/^builder\//, ''))]
}

if (process.argv[1] && new URL(import.meta.url).pathname === process.argv[1]) {
  let args
  try { args = unitTestArgsForPaths(process.argv.slice(2)) } catch (error) {
    console.error(error instanceof Error ? error.message : String(error))
    process.exitCode = 1
    process.exit()
  }
  if (existsSync('.git') && !process.env.CI) args.push('--reporter=default', `--reporter=${resolve('scripts/unit-progress-reporter.mjs')}`)
  const result = spawnSync('npm', args, { cwd: process.cwd(), stdio: 'inherit' })
  process.exitCode = result.status ?? 1
}
