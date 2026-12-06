import { randomUUID } from 'node:crypto'
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import type { McpDiagnostic, McpResponse, McpToolCallResult, StdioMcpClient } from './stdio-mcp-client.model'

const MAX_FRAME_BYTES: number = 6_356_992
const MAX_STDERR_BYTES: number = 65_536
const REQUEST_TIMEOUT_MS: number = 30_000
const STARTUP_TIMEOUT_MS: number = 10_000

export const composeLocalThemeCommand: string[] = [
  'docker', 'compose', '-f', 'compose.dev.yaml', 'exec', '-T',
  '-e', 'APP_ENV=local', '-e', 'FTB_LOCAL_MCP_ENABLED=true', 'demo-php', 'php', 'artisan', 'ftb:mcp',
]

class JsonRpcStdioClient implements StdioMcpClient {
  private readonly child: ChildProcessWithoutNullStreams
  private readonly pending = new Map<number, { resolve: (response: McpResponse) => void; reject: (error: Error) => void; timer: NodeJS.Timeout }>()
  private stdoutBuffer = ''
  private stderrBuffer = ''
  private requestId = 0
  private closed = false
  private readonly correlationId: string = `ftb-mcp-${randomUUID()}`
  private readonly started: Promise<void>

  constructor(command: string[]) {
    this.child = spawn(command[0], command.slice(1), { cwd: process.cwd(), stdio: ['pipe', 'pipe', 'pipe'] })
    this.child.stdout.setEncoding('utf8')
    this.child.stderr.setEncoding('utf8')
    this.child.stdout.on('data', (chunk: string) => this.receive(chunk))
    this.child.stderr.on('data', (chunk: string) => {
      if (Buffer.byteLength(this.stderrBuffer) + Buffer.byteLength(chunk) > MAX_STDERR_BYTES) this.fail(new Error('MCP stderr exceeded its bound.'))
      else this.stderrBuffer += chunk
    })
    this.started = new Promise<void>((resolve: () => void, reject: (error: Error) => void): void => {
      const timer: NodeJS.Timeout = setTimeout((): void => reject(this.diagnostic('startup_failed', 'spawn')), STARTUP_TIMEOUT_MS)
      this.child.once('spawn', (): void => { clearTimeout(timer); resolve() })
      this.child.once('error', (error: Error): void => { clearTimeout(timer); reject(this.diagnostic('startup_failed', error.message)) })
    })
     this.child.on('error', (error: Error): void => this.fail(error))
     this.child.on('close', (code: number | null): void => {
      this.closed = true
      if (code !== 0) this.fail(new Error(`MCP process exited with ${code}; stderr bytes=${Buffer.byteLength(this.stderrBuffer)}.`))
      else this.fail(new Error('MCP process closed before a response arrived.'))
    })
  }

  async initialize(): Promise<{ protocolVersion: string }> {
    const result = await this.request('initialize', {
      protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'ftb022-playwright', version: '1' },
    })
    this.notify('notifications/initialized')
    if (!result.protocolVersion) throw new Error('MCP initialize response omitted protocolVersion.')
    return { protocolVersion: result.protocolVersion }
  }

  ownerId(): string {
    return this.correlationId
  }

  async ready(): Promise<void> {
    await this.started
  }

  async listTools(): Promise<string[]> {
    const result = await this.request('tools/list', {})
    return (result.tools ?? []).map((tool) => tool.name)
  }

  async call(name: string, args: Record<string, unknown>): Promise<McpToolCallResult> {
    const result = await this.request('tools/call', { name, arguments: args })
    if (!result.structuredContent) throw new Error(`MCP tool ${name} omitted structuredContent.`)
    return { structuredContent: result.structuredContent, content: result.content, isError: result.isError }
  }

  async close(): Promise<void> {
    if (this.closed) return
    this.child.stdin.end()
     await new Promise<void>((resolve: () => void, reject: (error: Error) => void): void => {
       const timer: NodeJS.Timeout = setTimeout((): void => reject(new Error('MCP process did not exit after stdin EOF.')), 5_000)
       this.child.once('close', (code: number | null): void => {
        clearTimeout(timer)
        if (code === 0 && this.stderrBuffer.length === 0) resolve()
        else reject(new Error(`MCP process close failed; exit=${code}, stderr bytes=${Buffer.byteLength(this.stderrBuffer)}.`))
      })
    })
  }

  private request(method: string, params: Record<string, unknown>): Promise<NonNullable<McpResponse['result']>> {
    const id: number = ++this.requestId
    const message: string = JSON.stringify({ jsonrpc: '2.0', id, method, params })
    if (Buffer.byteLength(message) + 1 > MAX_FRAME_BYTES) return Promise.reject(new Error('MCP request exceeded its bound.'))
     return new Promise<NonNullable<McpResponse['result']>>((resolve: (value: NonNullable<McpResponse['result']>) => void, reject: (error: Error) => void): void => {
       const timer: NodeJS.Timeout = setTimeout((): void => {
        this.pending.delete(id)
        reject(this.diagnostic('request_timeout', method))
      }, REQUEST_TIMEOUT_MS)
      this.pending.set(id, {
        resolve: (response) => {
          if (response.error) reject(this.diagnostic('protocol_error', method))
          else if (response.result) resolve(response.result)
          else reject(new Error(`MCP request ${method} omitted result.`))
        }, reject, timer,
      })
       this.child.stdin.write(`${message}\n`, (error: Error | null | undefined): void => { if (error) this.fail(error) })
    })
  }

  private notify(method: string): void {
    this.child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method })}\n`)
  }

  private receive(chunk: string): void {
    this.stdoutBuffer += chunk
    if (Buffer.byteLength(this.stdoutBuffer) > MAX_FRAME_BYTES && !this.stdoutBuffer.includes('\n')) {
      this.fail(new Error('MCP stdout frame exceeded its bound.'))
      return
    }
    let newline: number = this.stdoutBuffer.indexOf('\n')
    while (newline >= 0) {
      const line: string = this.stdoutBuffer.slice(0, newline)
      this.stdoutBuffer = this.stdoutBuffer.slice(newline + 1)
      if (Buffer.byteLength(line) > MAX_FRAME_BYTES) { this.fail(new Error('MCP stdout frame exceeded its bound.')); return }
      try {
        const response: McpResponse = JSON.parse(line) as McpResponse
        if (response.id === undefined) { this.fail(new Error('MCP stdout contained a response without an id.')); return }
        const pending: { resolve: (response: McpResponse) => void; reject: (error: Error) => void; timer: NodeJS.Timeout } | undefined = this.pending.get(response.id)
        if (!pending) { this.fail(new Error('MCP stdout contained an unexpected response id.')); return }
        this.pending.delete(response.id)
        clearTimeout(pending.timer)
        pending.resolve(response)
      } catch (error) { this.fail(error instanceof Error ? error : new Error('Invalid MCP stdout JSON.')); return }
      newline = this.stdoutBuffer.indexOf('\n')
    }
  }

  private fail(error: Error): void {
    for (const request of this.pending.values()) {
      clearTimeout(request.timer)
      request.reject(error)
    }
    this.pending.clear()
    if (!this.closed) this.child.kill('SIGTERM')
  }

  private diagnostic(reason: McpDiagnostic['reason'], operation: string): Error {
    return new Error(JSON.stringify({ correlationId: this.correlationId, reason, operation }))
  }
}

export async function startStdioMcpClient(command: string[] = composeLocalThemeCommand): Promise<StdioMcpClient> {
  const client: JsonRpcStdioClient = new JsonRpcStdioClient(command)
  await client.ready()
  return client
}
