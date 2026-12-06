import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const defaultServer = 'filament-theme-builder'

export function validateProjectMcpConfig(config, server = defaultServer) {
  const entry = config?.mcp?.[server]
  if (!entry) return [`MCP server "${server}" is not configured in opencode.json`]
  const issues = []
  if (entry.enabled === false) issues.push(`MCP server "${server}" is disabled`)
  if (entry.type !== 'local') issues.push(`MCP server "${server}" must use type "local" (found ${entry.type ?? 'undefined'})`)
  if (!Array.isArray(entry.command) || entry.command.length === 0) {
    issues.push(`MCP server "${server}" needs a non-empty command array`)
  } else if (entry.command.some((part) => typeof part !== 'string' || part.length === 0)) {
    issues.push(`MCP server "${server}" command entries must be non-empty strings`)
  }
  return issues
}

export function loadProjectMcpConfig(root = process.cwd()) {
  return JSON.parse(readFileSync(resolve(root, 'opencode.json'), 'utf8'))
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const issues = validateProjectMcpConfig(loadProjectMcpConfig())
    if (issues.length > 0) {
      for (const issue of issues) console.error(`check:mcp: ${issue}`)
      process.exitCode = 1
    } else {
      console.log(`Project MCP config is valid for "${defaultServer}".`)
      console.log('This checks configuration only. Actual AI-client tool access needs a fresh OpenCode process; see docs/ai-operability/actual-client-verification.md.')
    }
  } catch (error) {
    console.error(`check:mcp: ${error instanceof Error ? error.message : String(error)}`)
    process.exitCode = 1
  }
}
