import assert from 'node:assert/strict'
import test from 'node:test'
import { checkVerificationRecords } from './check-verification-records.mjs'

const files = {
  'FTB-055': { evidence: 'docs/verification/ftb-055.md', history: 'docs/verification/ftb-055-history.md' },
}

const tickets = `
<a id="ftb-055"></a>
## FTB-055 — Topbar

**Status:** done

**Current acceptance evidence:** [Current acceptance](docs/verification/ftb-055.md)

**Historical evidence:** [History](docs/verification/ftb-055-history.md)
`

const records = {
  'FTB-055': {
    evidence: `# FTB-055\n\n## Current acceptance\n\nCurrent result.\n\n## Historical evidence\n\n- [History](./ftb-055-history.md)\n`,
    history: `# FTB-055 history\n\n## Historical pause\n\nOld result.\n`,
  },
}

test('accepts one current block and linked history records', () => {
  const result = checkVerificationRecords({ tickets, records, files })
  assert.equal(result.ok, true)
  assert.deepEqual(result.errors, [])
})

test('rejects duplicate current blocks and missing history links', () => {
  const result = checkVerificationRecords({
    tickets,
    records: {
      'FTB-055': {
        evidence: `${records['FTB-055'].evidence}\n## Current acceptance\n\nsecond\n`,
        history: '',
      },
    },
    files,
  })
  assert.equal(result.ok, false)
  assert.match(result.errors.join('\n'), /exactly one Current acceptance/)
  assert.match(result.errors.join('\n'), /history document is empty/)
})

test('rejects inline current/delta/closeout blocks in the tracker section', () => {
  const result = checkVerificationRecords({
    tickets: tickets.replace('**Status:** done', '**Status:** done\n\n**Progress delta — 2026-12-01:** stale\n\n**Closeout — 2026-12-08:** stale'),
    records,
    files,
  })
  assert.equal(result.ok, false)
  assert.match(result.errors.join('\n'), /inline Progress delta/)
  assert.match(result.errors.join('\n'), /inline Closeout/)
})

test('rejects missing or duplicate current evidence links', () => {
  const missing = checkVerificationRecords({ tickets: tickets.replace('**Current acceptance evidence:** [Current acceptance](docs/verification/ftb-055.md)', ''), records, files })
  assert.equal(missing.ok, false)
  assert.match(missing.errors.join('\n'), /exactly one Current acceptance evidence link/)
  const duplicate = checkVerificationRecords({ tickets: `${tickets}\n**Current acceptance evidence:** [Again](docs/verification/ftb-055.md)\n`, records, files })
  assert.equal(duplicate.ok, false)
  assert.match(duplicate.errors.join('\n'), /exactly one Current acceptance evidence link/)
})
