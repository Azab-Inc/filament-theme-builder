import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const defaultFiles = {
  tickets: 'TICKETS.md',
  issues: 'ISSUES.md',
  order: 'implementation-order.md',
}
const defaultRepository = 'Azab-Inc/filament-theme-builder'
export const trackerCheckScope = 'Local TICKETS.md, ISSUES.md, and implementation-order.md consistency only; remote GitHub and Project state are not verified.'

export function ticketAnchors(tickets) {
  return new Set([...tickets.matchAll(/<a id="(ftb-\d{3})"><\/a>/gi)].map((match) => match[1].toUpperCase()))
}

export function ticketReferences(markdown) {
  return new Set([...markdown.matchAll(/\b(FTB-\d{3})\b/gi)].map((match) => match[1].toUpperCase()))
}

export function issueLinks(markdown) {
  return [...markdown.matchAll(/https:\/\/github\.com\/([^/\s]+)\/([^/\s]+)\/issues\/(\d+)/g)].map((match) => ({
    repository: `${match[1]}/${match[2]}`,
    number: Number(match[3]),
  }))
}

export function ticketsFromIssueRows(issues) {
  const rows = new Map()
  for (const line of issues.split('\n')) {
    const cells = line.split('|').map((cell) => cell.trim())
    const ticket = cells[1]?.match(/^\[(FTB-\d{3})\]/)?.[1]
    if (!ticket) continue
    if (rows.has(ticket)) rows.get(ticket).duplicates += 1
    else rows.set(ticket, { status: cells[3] ?? '', duplicates: 0 })
  }
  return rows
}

export function ticketStatuses(tickets) {
  const anchors = [...tickets.matchAll(/<a id="(ftb-\d{3})"><\/a>/gi)]
  const statuses = new Map()
  anchors.forEach((anchor, index) => {
    const start = anchor.index
    const end = index + 1 < anchors.length ? anchors[index + 1].index : tickets.length
    const status = tickets.slice(start, end).match(/\*\*Status:\*\*\s*([^\n]+)/)?.[1]
    if (status) statuses.set(anchor[1].toUpperCase(), status)
  })
  return statuses
}

export function orderStatuses(order) {
  const statuses = new Map()
  for (const line of order.split('\n')) {
    const match = line.match(/^\d+\.\s*\[(FTB-\d{3})\]\([^)]*\)\s*—\s*(.*)$/)
    if (match) statuses.set(match[1].toUpperCase(), match[2])
  }
  return statuses
}

function statusCategory(text) {
  const headline = String(text).split(/[;(]/)[0]
  if (/\b(done|closed)\b/i.test(headline)) return 'done'
  if (/\b(open|in progress|backlog|blocked|todo|testing|planning)\b/i.test(headline)) return 'open'
  return undefined
}

export function checkTrackerParity({ tickets, issues, order, repository = defaultRepository }) {
  const errors = []
  const warnings = []
  const anchors = ticketAnchors(tickets)
  const references = new Set([...ticketReferences(issues), ...ticketReferences(order)])
  for (const ticket of [...references].sort()) {
    if (!anchors.has(ticket)) errors.push(`${ticket} is referenced in the issue index or implementation order but has no TICKETS.md anchor`)
  }

  const rows = ticketsFromIssueRows(issues)
  for (const [ticket, row] of rows) {
    if (!anchors.has(ticket)) errors.push(`${ticket} has an ISSUES.md row but no TICKETS.md anchor`)
    if (row.duplicates > 0) errors.push(`${ticket} appears in more than one ISSUES.md row`)
  }

  for (const link of issueLinks(issues)) {
    if (link.repository !== repository) errors.push(`ISSUES.md links to ${link.repository} instead of ${repository} (issue #${link.number})`)
  }

  const ticketStatus = ticketStatuses(tickets)
  const orderStatus = orderStatuses(order)
  for (const [ticket, row] of rows) {
    const rowStatus = row.status
    const localStatus = ticketStatus.get(ticket)
    const rowCategory = statusCategory(rowStatus)
    const localCategory = localStatus ? statusCategory(localStatus) : undefined
    if (rowCategory && localCategory && rowCategory !== localCategory) {
      errors.push(`${ticket} status disagrees: ISSUES.md says "${rowStatus}", TICKETS.md says "${localStatus}"`)
    }
  }

  for (const ticket of [...new Set([...ticketStatus.keys(), ...orderStatus.keys()])].sort()) {
    const localStatus = ticketStatus.get(ticket)
    const orderEntry = orderStatus.get(ticket)
    const localCategory = localStatus ? statusCategory(localStatus) : undefined
    const orderCategory = orderEntry ? statusCategory(orderEntry) : undefined
    if (orderCategory && localCategory && orderCategory !== localCategory) {
      errors.push(`${ticket} status disagrees: implementation-order.md says "${orderEntry}", TICKETS.md says "${localStatus}"`)
    }
  }

  return { ok: errors.length === 0, errors, warnings }
}

export function checkTrackerFiles({ root = process.cwd(), files = defaultFiles, repository = defaultRepository } = {}) {
  return checkTrackerParity({
    tickets: readFileSync(resolve(root, files.tickets), 'utf8'),
    issues: readFileSync(resolve(root, files.issues), 'utf8'),
    order: readFileSync(resolve(root, files.order), 'utf8'),
    repository,
  })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = checkTrackerFiles()
  for (const warning of result.warnings) console.warn(`warning: ${warning}`)
  for (const error of result.errors) console.error(`error: ${error}`)
  if (result.ok) console.log('Tracker references and status representations are consistent.')
  console.log(trackerCheckScope)
  process.exitCode = result.ok ? 0 : 1
}
