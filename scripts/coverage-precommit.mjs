import { execFileSync } from 'node:child_process'
import { checkStagedCoverageParity } from './coverage-check.mjs'

const stagedPaths = execFileSync('git', ['diff', '--cached', '--name-only', '--diff-filter=ACMR'], { encoding: 'utf8' }).split('\n').filter(Boolean)
const result = checkStagedCoverageParity({ stagedPaths })
if (!result.ok) {
  for (const issue of result.issues) console.error(`coverage precommit: ${issue}`)
  process.exitCode = 1
} else if (!result.skipped) console.log('Staged coverage Markdown parity passed.')
