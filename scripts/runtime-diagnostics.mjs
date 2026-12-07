import { execFileSync } from 'node:child_process'
import { isAbsolute, relative, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const composeProjectLabel = 'com.docker.compose.project'
const composeServiceLabel = 'com.docker.compose.service'
const composeWorkingDirectoryLabel = 'com.docker.compose.project.working_dir'
const composeConfigFilesLabel = 'com.docker.compose.project.config_files'
const relayEnvironmentVariable = 'FTB_LOCAL_MCP_ENABLED'
const octaneEnvironmentVariable = 'OCTANE_SERVER'
const workerFlagPattern = /^--(workers|max-requests)(?:=(.*))?$/
const enabledFlagValues = new Set(['1', 'true', 'yes', 'on'])
export const dockerTimeoutMs = 15_000

export class RuntimeDiagnosticsError extends Error {
  constructor(message, options = {}) {
    super(message, options)
    this.name = 'RuntimeDiagnosticsError'
  }
}

export class RuntimeDiagnosticsUsageError extends RuntimeDiagnosticsError {
  constructor(message) {
    super(message)
    this.name = 'RuntimeDiagnosticsUsageError'
  }
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function readLabel(container, label) {
  const labels = isRecord(container.Config) && isRecord(container.Config.Labels) ? container.Config.Labels : {}
  const value = labels[label]
  return typeof value === 'string' && value.length > 0 ? value : null
}

function readEnvironment(container, name) {
  const environment = isRecord(container.Config) && Array.isArray(container.Config.Env) ? container.Config.Env : []
  const prefix = `${name}=`
  const entry = environment.find((candidate) => typeof candidate === 'string' && candidate.startsWith(prefix))
  return entry === undefined ? null : entry.slice(prefix.length)
}

function configuredWorkerFlags(container) {
  const config = isRecord(container.Config) ? container.Config : {}
  const argumentsList = [...(Array.isArray(config.Entrypoint) ? config.Entrypoint : []), ...(Array.isArray(config.Cmd) ? config.Cmd : [])]
  const flags = []
  for (let index = 0; index < argumentsList.length; index += 1) {
    const argument = argumentsList[index]
    if (typeof argument !== 'string') continue
    const match = workerFlagPattern.exec(argument)
    if (match === null) continue
    if (match[2] !== undefined) {
      flags.push(argument)
      continue
    }
    const next = argumentsList[index + 1]
    if (typeof next === 'string' && !next.startsWith('--')) {
      flags.push(`${argument} ${next}`)
      index += 1
    } else {
      flags.push(argument)
    }
  }
  return flags
}

function publishedEndpoints(container) {
  const ports = isRecord(container.NetworkSettings) && isRecord(container.NetworkSettings.Ports) ? container.NetworkSettings.Ports : {}
  const endpoints = []
  for (const [containerPort, bindings] of Object.entries(ports)) {
    if (!Array.isArray(bindings)) continue
    for (const binding of bindings) {
      if (!isRecord(binding) || typeof binding.HostPort !== 'string' || binding.HostPort.length === 0) continue
      const host = typeof binding.HostIp === 'string' && binding.HostIp.length > 0 ? binding.HostIp : '0.0.0.0'
      endpoints.push(`${host}:${binding.HostPort}->${containerPort}`)
    }
  }
  return endpoints.sort()
}

function relayStatus(container) {
  const configuredValue = readEnvironment(container, relayEnvironmentVariable)
  if (configuredValue === null) return { environmentVariable: relayEnvironmentVariable, enabled: false, source: 'default' }
  return { environmentVariable: relayEnvironmentVariable, enabled: enabledFlagValues.has(configuredValue.toLowerCase()), source: 'environment' }
}

function configFiles(container) {
  const configured = readLabel(container, composeConfigFilesLabel)
  return configured === null ? [] : configured.split(',').map((path) => path.trim()).filter(Boolean)
}

function withinRoot(root, candidate) {
  const absoluteCandidate = isAbsolute(candidate) ? candidate : resolve(root, candidate)
  const relativePath = relative(resolve(root), resolve(absoluteCandidate))
  return relativePath === '' || (!relativePath.startsWith('..') && !isAbsolute(relativePath))
}

function belongsToRepository(root, container) {
  const workingDirectory = readLabel(container, composeWorkingDirectoryLabel)
  if (workingDirectory !== null && withinRoot(root, workingDirectory)) return true
  return configFiles(container).some((path) => withinRoot(root, path))
}

export function summarizeComposeContainer(container) {
  const name = typeof container.Name === 'string' ? container.Name.replace(/^\/+/, '') : String(container.Id ?? 'unknown')
  return {
    container: name,
    project: readLabel(container, composeProjectLabel) ?? 'unknown',
    service: readLabel(container, composeServiceLabel) ?? 'unknown',
    state: isRecord(container.State) && typeof container.State.Status === 'string' ? container.State.Status : 'unknown',
    health: isRecord(container.State) && isRecord(container.State.Health) && typeof container.State.Health.Status === 'string' ? container.State.Health.Status : null,
    endpoints: publishedEndpoints(container),
    workerFlags: configuredWorkerFlags(container),
    octaneServer: readEnvironment(container, octaneEnvironmentVariable),
    relay: relayStatus(container),
    configFiles: configFiles(container),
  }
}

function availableProjects(summaries) {
  return [...new Set(summaries.map((summary) => summary.project))].sort()
}

export function selectRuntimeScope(summaries, { project, container } = {}) {
  if (project !== undefined && container !== undefined) {
    throw new RuntimeDiagnosticsUsageError('Use only one of --project or --container; they cannot be used together.')
  }
  const projects = availableProjects(summaries)
  if (container !== undefined) {
    const matches = summaries.filter((summary) => summary.container === container || summary.container.startsWith(container))
    if (matches.length === 0) {
      throw new RuntimeDiagnosticsError(`No repository Compose container matches "${container}". Available containers: ${summaries.map((summary) => summary.container).sort().join(', ') || 'none'}.`)
    }
    if (matches.length > 1) {
      throw new RuntimeDiagnosticsError(`Container selector "${container}" is ambiguous: ${matches.map((summary) => summary.container).sort().join(', ')}. Re-run with an exact container name.`)
    }
    return { project: matches[0].project, services: matches }
  }

  if (project !== undefined) {
    const services = summaries.filter((summary) => summary.project === project).sort((left, right) => left.service.localeCompare(right.service))
    if (services.length === 0) {
      throw new RuntimeDiagnosticsError(`No repository Compose project matches "${project}". Available projects: ${projects.join(', ') || 'none'}. Run this diagnostic from the repository root or pass --project <name>.`)
    }
    return { project, services }
  }

  const running = summaries.filter((summary) => summary.state === 'running')
  const candidates = running.length > 0 ? running : summaries
  const candidateProjects = availableProjects(candidates)
  if (candidateProjects.length === 0) {
    throw new RuntimeDiagnosticsError('No repository Compose containers were found. Start compose.dev.yaml or compose.prod.yaml from the repository root, then re-run this read-only diagnostic.')
  }
  if (candidateProjects.length > 1) {
    throw new RuntimeDiagnosticsError(`Ambiguous Compose projects for this repository: ${candidateProjects.join(', ')}. Re-run with --project <name> or --container <name>.`)
  }
  const selected = summaries.filter((summary) => summary.project === candidateProjects[0]).sort((left, right) => left.service.localeCompare(right.service))
  return { project: candidateProjects[0], services: selected }
}

function defaultRunDocker(args) {
  return execFileSync('docker', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: dockerTimeoutMs })
}

function invokeDocker(runDocker, args) {
  try {
    return runDocker(args)
  } catch (error) {
    if (error instanceof RuntimeDiagnosticsError) throw error
    const stderr = typeof error.stderr === 'string' ? error.stderr.trim() : ''
    const detail = error.code === 'ENOENT' ? 'the "docker" command was not found' : stderr || error.message
    throw new RuntimeDiagnosticsError(`Docker CLI or daemon is unavailable: ${detail}. Run this read-only diagnostic on the host with Docker running and access to the Docker socket; do not run it inside an application container.`, { cause: error })
  }
}

export function collectRuntimeDiagnostics({ root = process.cwd(), project, container, runDocker = defaultRunDocker } = {}) {
  const containerIds = invokeDocker(runDocker, ['ps', '-aq', '--filter', `label=${composeProjectLabel}`])
    .split('\n')
    .map((value) => value.trim())
    .filter(Boolean)
    .filter((value, index, values) => values.indexOf(value) === index)
  if (containerIds.length === 0) {
    const selector = project !== undefined ? ` for --project "${project}"` : container !== undefined ? ` for --container "${container}"` : ''
    throw new RuntimeDiagnosticsError(`No repository Compose containers were found${selector}. Start compose.dev.yaml or compose.prod.yaml from the repository root, then re-run this read-only diagnostic.`)
  }

  let inspected
  try {
    inspected = JSON.parse(invokeDocker(runDocker, ['inspect', ...containerIds]))
  } catch (error) {
    if (error instanceof RuntimeDiagnosticsError) throw error
    throw new RuntimeDiagnosticsError(`Docker returned unreadable container metadata: ${error instanceof Error ? error.message : String(error)}.`, { cause: error })
  }
  if (!Array.isArray(inspected)) {
    throw new RuntimeDiagnosticsError('Docker returned unexpected container metadata; expected an inspect array.')
  }

  const summaries = inspected.filter((entry) => isRecord(entry) && belongsToRepository(root, entry)).map(summarizeComposeContainer)
  if (summaries.length === 0) {
    throw new RuntimeDiagnosticsError(`No Compose containers rooted in ${resolve(root)} were found. Start compose.dev.yaml or compose.prod.yaml from this repository, then re-run with --project <name>.`)
  }

  const scope = selectRuntimeScope(summaries, { project, container })
  return { root, project: scope.project, services: scope.services, availableProjects: availableProjects(summaries) }
}

function usage() {
  return [
    'Usage: node scripts/runtime-diagnostics.mjs [--project <name> | --container <name>] [--root <path>] [--json]',
    '',
    'Read-only. Discovers repository Compose containers from Docker labels, then reports',
    'services, published endpoints, health, worker flags, and relay enablement.',
  ].join('\n')
}

function requireOptionValue(value, name) {
  if (typeof value !== 'string' || value.trim() === '' || value.startsWith('--')) {
    throw new RuntimeDiagnosticsUsageError(`--${name} requires a value.\n\n${usage()}`)
  }
  return value
}

export function parseArguments(argv) {
  const options = { format: 'text' }
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index]
    if (argument === '--help' || argument === '-h') options.help = true
    else if (argument === '--json') options.format = 'json'
    else if (argument === '--project') options.project = requireOptionValue(argv[++index], 'project')
    else if (argument.startsWith('--project=')) options.project = requireOptionValue(argument.slice('--project='.length), 'project')
    else if (argument === '--container') options.container = requireOptionValue(argv[++index], 'container')
    else if (argument.startsWith('--container=')) options.container = requireOptionValue(argument.slice('--container='.length), 'container')
    else if (argument === '--root') options.root = requireOptionValue(argv[++index], 'root')
    else if (argument.startsWith('--root=')) options.root = requireOptionValue(argument.slice('--root='.length), 'root')
    else throw new RuntimeDiagnosticsUsageError(`Unknown argument: ${argument}\n\n${usage()}`)
  }
  if (options.project !== undefined && options.container !== undefined) {
    throw new RuntimeDiagnosticsUsageError('Use only one of --project or --container; they cannot be used together.')
  }
  return options
}

function formatReport(report) {
  const lines = [`Repository: ${report.root}`, `Project: ${report.project ?? 'none'}`]
  for (const service of report.services) {
    lines.push(`- ${service.service} (${service.container})`)
    lines.push(`  state: ${service.state}; health: ${service.health ?? 'none'}`)
    lines.push(`  endpoints: ${service.endpoints.length > 0 ? service.endpoints.join(', ') : 'none published'}`)
    lines.push(`  worker flags: ${service.workerFlags.length > 0 ? service.workerFlags.join(' ') : 'none configured'}`)
    lines.push(`  octane server: ${service.octaneServer ?? 'not set'}`)
    lines.push(`  relay: ${service.relay.enabled ? 'enabled' : 'disabled'} (${service.relay.source})`)
  }
  return lines.join('\n')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const options = parseArguments(process.argv.slice(2))
    if (options.help) {
      console.log(usage())
    } else {
      const report = collectRuntimeDiagnostics({ root: options.root, project: options.project, container: options.container })
      console.log(options.format === 'json' ? JSON.stringify(report, null, 2) : formatReport(report))
    }
  } catch (error) {
    console.error(`runtime-diagnostics: ${error instanceof Error ? error.message : String(error)}`)
    process.exitCode = error instanceof RuntimeDiagnosticsUsageError ? 2 : 1
  }
}
