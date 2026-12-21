import { atomicJson } from './verification-progress.mjs'
import { dirname, join } from 'node:path'

const identifier = value => typeof value === 'string' && /^[a-zA-Z0-9_.-]{1,120}$/.test(value) ? value : null
const metric = value => Number.isFinite(value) && value >= 0 ? value : null

// Message updates are cumulative. Replace each message by ID instead of summing deltas.
export function clientMetadata(phasePath) {
  const messages = new Map()
  const names = new Set()
  let tools = 0
  let dropped = 0
  function summary() {
    const rows = [...messages.values()]
    const sum = key => rows.length && rows.every(row => row[key] !== null) ? rows.reduce((total, row) => total + row[key], 0) : null
    return { sessionIds: [...new Set(rows.map(row => row.session))], models: [...new Set(rows.map(row => row.model))], assistantMessages: rows.length, inputTokens: sum('input'), outputTokens: sum('output'), reportedCostUsd: sum('cost'), toolCalls: tools, toolNames: [...names], dropped, complete: !dropped && rows.length > 0 && rows.every(row => Object.values(row).every(v => v !== null)) }
  }
  function save() { if (phasePath) atomicJson(join(dirname(phasePath), 'session-metadata.json'), summary()) }
  return {
    summary,
    tool(name) { if (identifier(name) && (names.size < 128 || names.has(name))) names.add(name); else dropped++; tools++; save() },
    message(info) {
      if (info?.role !== 'assistant') return
      if (!identifier(info.id) || (messages.size >= 512 && !messages.has(info.id))) { dropped++; save(); return }
      const model = identifier(info.providerID) && identifier(info.modelID) ? `${info.providerID}/${info.modelID}` : null
      messages.set(info.id, { session: identifier(info.sessionID), model, input: metric(info.tokens?.input), output: metric(info.tokens?.output), cost: metric(info.cost) })
      save()
    },
  }
}
