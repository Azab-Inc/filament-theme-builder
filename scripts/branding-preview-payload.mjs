import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

export const brandingSettingOrder = ['appName', 'lightLogo', 'darkLogo', 'favicon', 'logoHeight', 'brandTypography', 'contentWidth', 'sidebar', 'topNavigation', 'topbar']

export class BrandingPreviewUsageError extends Error {
  constructor(message) {
    super(message)
    this.name = 'BrandingPreviewUsageError'
  }
}

export async function loadAuthoritativeBranding(root = process.cwd()) {
  const modulePath = resolve(root, 'builder/src/utils/panel-branding-validation.ts')
  const module = await import(pathToFileURL(modulePath).href)
  if (typeof module.createDefaultPanelBrandingSettings !== 'function' || typeof module.validatePanelBrandingSettings !== 'function') {
    throw new Error(`Authoritative branding module at ${modulePath} does not export defaults and validation.`)
  }
  return {
    defaults: module.createDefaultPanelBrandingSettings(),
    validate: (value) => module.validatePanelBrandingSettings(value),
  }
}

function cloneDefaults(defaults) {
  return JSON.parse(JSON.stringify(defaults))
}

function encodePayload(settings) {
  return Buffer.from(JSON.stringify(settings), 'utf8').toString('base64')
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function inferredExplicitSettings(input) {
  return brandingSettingOrder.filter((setting) => Object.prototype.hasOwnProperty.call(input, setting))
}

function invalidResult(defaults, error) {
  return {
    status: 'invalid-input',
    fallback: true,
    payload: encodePayload(defaults),
    settings: defaults,
    error,
  }
}

export function buildBrandingPreviewPayload(input, authoritative) {
  const defaults = cloneDefaults(authoritative.defaults)
  if (!isRecord(input)) {
    return invalidResult(defaults, { path: '', message: 'Branding input must be a JSON object.' })
  }

  const candidate = { ...defaults, ...input }
  if (!Object.prototype.hasOwnProperty.call(input, 'explicitSettings')) candidate.explicitSettings = inferredExplicitSettings(input)

  const validation = authoritative.validate(candidate)
  if (!validation.valid) return invalidResult(defaults, { path: validation.path, message: validation.message })

  return {
    status: 'valid',
    fallback: false,
    payload: encodePayload(validation.settings),
    settings: validation.settings,
    error: null,
  }
}

function parseHttpUrl(value) {
  let url
  try {
    url = new URL(value)
  } catch {
    throw new BrandingPreviewUsageError('--base-url must be a valid absolute URL.')
  }
  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new BrandingPreviewUsageError('--base-url must use http or https.')
  }
  return url
}

export function previewUrl(baseUrl, payload) {
  const url = parseHttpUrl(baseUrl)
  url.searchParams.set('ftb_branding', payload)
  return url.toString()
}

function usage() {
  return [
    'Usage: node scripts/branding-preview-payload.mjs [--input <file> | --json <inline-json>] [--base-url <url>] [--format json]',
    '',
    'Validates a complete branding preview payload using the builder\'s authoritative',
    'defaults and validation. Missing settings inherit defaults; invalid input falls back',
    'to authoritative defaults and exits with code 2.',
  ].join('\n')
}

function requireOptionValue(value, name) {
  if (typeof value !== 'string' || value.trim() === '' || value.startsWith('--')) {
    throw new BrandingPreviewUsageError(`--${name} requires a value.\n\n${usage()}`)
  }
  return value
}

export function parseArguments(argv) {
  const options = { format: 'text' }
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index]
    if (argument === '--help' || argument === '-h') options.help = true
    else if (argument === '--input') options.input = requireOptionValue(argv[++index], 'input')
    else if (argument.startsWith('--input=')) options.input = requireOptionValue(argument.slice('--input='.length), 'input')
    else if (argument === '--json') options.json = requireOptionValue(argv[++index], 'json')
    else if (argument.startsWith('--json=')) options.json = requireOptionValue(argument.slice('--json='.length), 'json')
    else if (argument === '--base-url') options.baseUrl = requireOptionValue(argv[++index], 'base-url')
    else if (argument.startsWith('--base-url=')) options.baseUrl = requireOptionValue(argument.slice('--base-url='.length), 'base-url')
    else if (argument === '--format') options.format = requireOptionValue(argv[++index], 'format')
    else if (argument.startsWith('--format=')) options.format = requireOptionValue(argument.slice('--format='.length), 'format')
    else throw new BrandingPreviewUsageError(`Unknown argument: ${argument}\n\n${usage()}`)
  }
  if (options.input !== undefined && options.json !== undefined) throw new BrandingPreviewUsageError('Use only one of --input or --json.')
  if (options.format !== undefined && !['text', 'json'].includes(options.format)) throw new BrandingPreviewUsageError(`Unsupported --format "${options.format}". Use text or json.`)
  if (options.baseUrl !== undefined) parseHttpUrl(options.baseUrl)
  return options
}

function readInput(options) {
  if (options.input !== undefined) return JSON.parse(readFileSync(resolve(options.input), 'utf8'))
  if (options.json !== undefined) return JSON.parse(options.json)
  return {}
}

function outputResult(result, options) {
  const output = {
    status: result.status,
    fallback: result.fallback,
    error: result.error,
    payload: result.payload,
    settings: result.settings,
    ...(options.baseUrl === undefined ? {} : { url: previewUrl(options.baseUrl, result.payload) }),
  }
  if (options.format === 'json') return JSON.stringify(output, null, 2)
  const lines = [`status: ${result.status}`]
  if (result.error !== null) lines.push(`error: ${result.error.path || '<root>'}: ${result.error.message}`)
  if (result.fallback) lines.push('fallback: authoritative branding defaults')
  lines.push(`payload: ${result.payload}`)
  if (output.url !== undefined) lines.push(`url: ${output.url}`)
  lines.push(`settings: ${JSON.stringify(result.settings)}`)
  return lines.join('\n')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const options = parseArguments(process.argv.slice(2))
    if (options.help) {
      console.log(usage())
    } else {
      const authoritative = await loadAuthoritativeBranding()
      const result = buildBrandingPreviewPayload(readInput(options), authoritative)
      console.log(outputResult(result, options))
      if (result.status !== 'valid') {
        console.error(`branding-preview-payload: ${result.error?.path || '<root>'}: ${result.error?.message ?? 'invalid branding input'}; using authoritative defaults.`)
        process.exitCode = 2
      }
    }
  } catch (error) {
    console.error(`branding-preview-payload: ${error instanceof Error ? error.message : String(error)}`)
    process.exitCode = error instanceof BrandingPreviewUsageError ? 2 : 1
  }
}
