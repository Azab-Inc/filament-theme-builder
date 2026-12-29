import {readFileSync,writeFileSync} from 'node:fs'
import {syncCoverageManifestCopy} from '../builder/scripts/sync-coverage-manifest.mjs'

const checkpoint = JSON.parse(readFileSync('builder/src/registry/coverage-checkpoint.json'))
const path = 'COVERAGE.md'
const source = readFileSync(path,'utf8')
const boundary = source.indexOf('## Historical demo-panel coverage record')
if (boundary < 0) throw new Error('Missing historical boundary')
const ledger = source.slice(0,boundary).replace(/^\| `([^`]+)` \| [^|]+ \| (partial|supported|not-applicable) \| .*$/gm,(line,id,status) => {
  if (checkpoint.supported[id] && status === 'supported') return line
  const cells = line.split('|')
  if (cells.length !== 8 || cells[4].trim()==='none') throw new Error(`Manual disposition required: ${id}`)
  const alias = checkpoint.aliases[id]
  if (alias) {
    cells[3]=' not-applicable '
    cells[6]=` Not applicable: ${alias.owner} owns the same ${alias.projection} element emitted by filament/support/${alias.source}; both modes exercised on ${alias.fixture}. `
    return cells.join('|')
  }
  const proof = checkpoint.supported[id]
  if (proof) {
    cells[3]=' supported '
    cells[5]=` \`${proof.fixture}\` `
    cells[6]=` Verified ${proof.projection} on ${proof.fixture}: ${proof.assertion}. `
    return cells.join('|')
  }
  if (status==='partial') return line
  cells[3]=' partial '
  cells[6]=checkpoint.candidates[id] ? ` Shared owner candidate ${checkpoint.candidates[id][0]}; full equivalence remains unproven. ` : ' Registry surface available; independent variant and state evidence incomplete. '
  return cells.join('|')
})
writeFileSync(path,ledger+source.slice(boundary))
syncCoverageManifestCopy()
