import assert from 'node:assert/strict'
import test from 'node:test'

const { checkTrackerParity, ticketAnchors, trackerCheckScope } = await import('./check-tracker-parity.mjs')

const tickets = `
<a id="ftb-055"></a>
## FTB-055 — Topbar visibility

**Status:** Open / In progress

<a id="ftb-052"></a>
## FTB-052 — Done ticket

**Status:** Done

<a id="ftb-018"></a>
## FTB-018 — Prerequisite

**Status:** Done
`

const issues = `
| Ticket | Issue | Status | Scope | Dependencies |
| --- | --- | --- | --- | --- |
| [FTB-055](https://github.com/Azab-Inc/filament-theme-builder/issues/55) | [#55](https://github.com/Azab-Inc/filament-theme-builder/issues/55) | Open / In progress | Topbar | FTB-018 |
| [FTB-052](https://github.com/Azab-Inc/filament-theme-builder/issues/52) | [#52](https://github.com/Azab-Inc/filament-theme-builder/issues/52) | Done | Other | — |
`

const order = `
1. [FTB-052](https://github.com/Azab-Inc/filament-theme-builder/issues/52) — Done
3. [FTB-055](https://github.com/Azab-Inc/filament-theme-builder/issues/55) — currently **open / in progress**
`

test('extracts ticket anchors from TICKETS.md', () => {
  assert.deepEqual([...ticketAnchors(tickets)].sort(), ['FTB-018', 'FTB-052', 'FTB-055'])
})

test('accepts consistent tracker references', () => {
  const result = checkTrackerParity({ tickets, issues, order })
  assert.equal(result.ok, true)
  assert.deepEqual(result.errors, [])
  assert.deepEqual(result.warnings, [])
})

test('rejects references without a TICKETS.md anchor', () => {
  const result = checkTrackerParity({ tickets, issues, order: `${order}\n4. [FTB-999](https://github.com/Azab-Inc/filament-theme-builder/issues/999) — Open\n` })
  assert.equal(result.ok, false)
  assert.match(result.errors.join('\n'), /FTB-999 .* no TICKETS\.md anchor/)
})

test('rejects issue links outside the configured repository', () => {
  const result = checkTrackerParity({
    tickets,
    issues: issues.replace('https://github.com/Azab-Inc/filament-theme-builder/issues/52', 'https://github.com/elsewhere/filament-theme-builder/issues/52'),
    order,
  })
  assert.equal(result.ok, false)
  assert.match(result.errors.join('\n'), /elsewhere\/filament-theme-builder/)
})

test('rejects duplicate ISSUES.md rows', () => {
  const row = '| [FTB-055](https://github.com/Azab-Inc/filament-theme-builder/issues/55) | [#55](https://github.com/Azab-Inc/filament-theme-builder/issues/55) | Open / In progress | Topbar | FTB-018 |'
  const result = checkTrackerParity({ tickets, issues: `${issues}\n${row}\n`, order })
  assert.equal(result.ok, false)
  assert.match(result.errors.join('\n'), /FTB-055 appears in more than one ISSUES\.md row/)
})

test('rejects ISSUES.md status disagreement as an error', () => {
  const result = checkTrackerParity({
    tickets,
    issues: issues.replace('Open / In progress', 'Done'),
    order,
  })
  assert.equal(result.ok, false)
  assert.deepEqual(result.warnings, [])
  assert.match(result.errors.join('\n'), /FTB-055 status disagrees: ISSUES\.md says "Done"/)
})

test('rejects implementation-order status disagreement as an error', () => {
  const result = checkTrackerParity({
    tickets,
    issues,
    order: order.replace('currently **open / in progress**', 'Done'),
  })
  assert.equal(result.ok, false)
  assert.deepEqual(result.warnings, [])
  assert.match(result.errors.join('\n'), /FTB-055 status disagrees: implementation-order\.md says "Done"/)
})

test('rejects ticket/order status disagreement when the ticket has no ISSUES.md row', () => {
  const result = checkTrackerParity({
    tickets,
    issues,
    order: `${order}
4. [FTB-018](https://github.com/Azab-Inc/filament-theme-builder/issues/18) — Open
`,
  })
  assert.equal(result.ok, false)
  assert.deepEqual(result.warnings, [])
  assert.match(result.errors.join('\n'), /FTB-018 status disagrees: implementation-order\.md says "Open", TICKETS\.md says "Done"/)
})

test('does not compare statuses when one representation has no status', () => {
  const ticketsWithoutStatus = '<a id="ftb-018"></a>\n## FTB-018 — Prerequisite\n'
  const issuesWithoutRows = '| Ticket | Issue | Status | Scope | Dependencies |\n| --- | --- | --- | --- | --- |\n'
  const orderWithStatus = '1. [FTB-018](https://github.com/Azab-Inc/filament-theme-builder/issues/18) — Open\n'
  const result = checkTrackerParity({ tickets: ticketsWithoutStatus, issues: issuesWithoutRows, order: orderWithStatus })
  assert.equal(result.ok, true)
  assert.deepEqual(result.errors, [])
})

test('states that tracker checks are local-only', () => {
  assert.match(trackerCheckScope, /^Local /)
  assert.match(trackerCheckScope, /remote GitHub and Project state are not verified/)
})
