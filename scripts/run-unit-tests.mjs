import { spawnSync } from 'node:child_process'
import { unitTestTimeoutMs } from './root-contracts.mjs'

export const unitTestArgs = ['--prefix', 'builder', 'run', 'test:unit', '--', '--run', `--testTimeout=${unitTestTimeoutMs}`, `--hookTimeout=${unitTestTimeoutMs}`]

if (process.argv[1] && new URL(import.meta.url).pathname === process.argv[1]) {
  const result = spawnSync('npm', unitTestArgs, { cwd: process.cwd(), stdio: 'inherit' })
  process.exitCode = result.status ?? 1
}
