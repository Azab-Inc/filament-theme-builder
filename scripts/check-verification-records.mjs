import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

export const verificationRecordFiles = {
  'FTB-055': {
    evidence: 'docs/verification/ftb-055.md',
    history: 'docs/verification/ftb-055-history.md',
  },
}

const historicalLabels = ['Progress delta', 'Closeout', 'Historical pause', 'Historical implementation snapshot', 'Historical reconciliation', 'Saved prerequisite', 'Snapshot']

function ticketSection(tickets, ticket) {
  const marker = `<a id="${ticket.toLowerCase()}"></a>`
  const start = tickets.toLowerCase().indexOf(marker)
  if (start < 0) return undefined
  const next = tickets.toLowerCase().indexOf('<a id="ftb-', start + marker.length)
  return tickets.slice(start, next < 0 ? tickets.length : next)
}

function countMatches(value, pattern) {
  return [...value.matchAll(pattern)].length
}

export function checkVerificationRecords({ tickets, records, files = verificationRecordFiles }) {
  const errors = []
  for (const [ticket, paths] of Object.entries(files)) {
    const section = ticketSection(tickets, ticket)
    if (!section) {
      errors.push(`${ticket} has no TICKETS.md anchor`)
      continue
    }
    if (countMatches(section, /^\*\*Status:\*\*/gm) !== 1) errors.push(`${ticket} must have exactly one Status line`)
    if (countMatches(section, /^\*\*Current acceptance evidence:\*\*/gm) !== 1) errors.push(`${ticket} must have exactly one Current acceptance evidence link`)
    else if (!section.includes(`](${paths.evidence})`)) errors.push(`${ticket} current evidence link must target ${paths.evidence}`)
    if (countMatches(section, /^\*\*Historical evidence:\*\*/gm) !== 1) errors.push(`${ticket} must have exactly one Historical evidence link`)
    else if (!section.includes(`](${paths.history})`)) errors.push(`${ticket} historical evidence link must target ${paths.history}`)
    for (const label of historicalLabels) {
      if (new RegExp(`^\\*\\*${label}\\b`, 'm').test(section)) errors.push(`${ticket} contains inline ${label} text; move it to the linked history document`)
    }

    const record = records[ticket]
    if (!record) {
      errors.push(`${ticket} verification records are missing`)
      continue
    }
    if (countMatches(record.evidence, /^## Current acceptance\b/gm) !== 1) errors.push(`${ticket} evidence must have exactly one Current acceptance heading`)
    if (countMatches(record.evidence, /^## Historical evidence\b/gm) !== 1) errors.push(`${ticket} evidence must link history from exactly one Historical evidence heading`)
    if (!record.history.trim()) errors.push(`${ticket} history document is empty`)
    else if (countMatches(record.history, /^## /gm) === 0) errors.push(`${ticket} history document has no historical sections`)
  }
  return { ok: errors.length === 0, errors }
}

export function checkVerificationRecordFiles({ root = process.cwd(), files = verificationRecordFiles } = {}) {
  const tickets = readFileSync(resolve(root, 'TICKETS.md'), 'utf8')
  const records = Object.fromEntries(Object.entries(files).map(([ticket, paths]) => [ticket, {
    evidence: readFileSync(resolve(root, paths.evidence), 'utf8'),
    history: readFileSync(resolve(root, paths.history), 'utf8'),
  }]))
  return checkVerificationRecords({ tickets, records, files })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = checkVerificationRecordFiles()
  for (const error of result.errors) console.error(`error: ${error}`)
  console.log('Local verification record check only; remote GitHub and Project state are not verified.')
  process.exitCode = result.ok ? 0 : 1
}
