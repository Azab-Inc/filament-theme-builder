import { createHash } from 'node:crypto'

const minute = 60_000
export const deadlines = Object.freeze({ ordinary: 5 * minute, units: 30 * minute, browser: 15 * minute, supervisorGrace: minute })
export function deadline(entry) {
  const ms = entry.timeoutMs ?? (entry.id === 'units' ? deadlines.units : entry.id?.startsWith('browser-') ? deadlines.browser : deadlines.ordinary)
  if (!Number.isSafeInteger(ms) || ms < 1 || ms > deadlines.units) throw new Error('Invalid canonical command timeout')
  return ms
}

// Keep real-provider opt-ins, arbitrary Node preload options and credentials out of ordinary checks.
const allowed = new Set(['PATH', 'HOME', 'USER', 'SHELL', 'LANG', 'LC_ALL', 'TZ', 'TMPDIR', 'TMP', 'TEMP', 'SystemRoot', 'PATHEXT', 'CI', 'TERM', 'NO_COLOR', 'FORCE_COLOR', 'FTB_BASE_REF', 'FTB_STANDARDS_BASELINE_REF', 'STANDARDS_BASE_REF', 'COMPOSE_E2E', 'COMPOSE_BASE_URL', 'COMPOSE_PROJECT_NAME', 'GATEWAY_PORT', 'PLAYWRIGHT_BROWSERS_PATH', 'PLAYWRIGHT_BASE_URL', 'XDG_CACHE_HOME', 'XDG_RUNTIME_DIR', 'DOCKER_HOST', 'DOCKER_CONTEXT', 'NODE_ENV', 'APP_ENV', 'APP_URL', 'VITE_DEMO_URL'])
export function checkEnvironment(overrides = {}, source = process.env) {
  return Object.fromEntries(Object.entries({ ...source, ...overrides }).filter(([key]) => allowed.has(key)))
}

const shared = ['scripts', 'docker', 'Jenkinsfile', 'Dockerfile', 'Dockerfile.dev', 'compose.dev.yaml', 'compose.prod.yaml', 'package.json', 'package-lock.json', 'playwright.config.ts', 'tsconfig.e2e.json', '.githooks', '.gitignore']
const sources = [...shared, 'builder', 'demo', 'e2e', 'COVERAGE.md', 'docs/superpowers/specs']
export function checkInputs(id) {
  if (id?.startsWith('browser-')) return [...sources, 'SPECS.md', 'ARCHITECTURE.md', 'docs/verification/ftb-056-inventory.md', 'opencode.json']
  if (id === 'units' || id === 'units-changed' || id === 'registry') return [...shared, 'builder', 'demo', 'COVERAGE.md', 'docs/superpowers/specs', 'SPECS.md', 'ARCHITECTURE.md', 'docs/verification/ftb-056-inventory.md']
  if (id === 'builder-types' || id === 'builder-build') return [...shared, 'builder', 'demo/resources', 'COVERAGE.md']
  if (id === 'e2e-types') return sources
  if (id === 'php') return [...shared, 'demo', 'builder/src/registry', 'COVERAGE.md', 'docs/superpowers/specs', 'SPECS.md']
  if (id === 'trackers') return [...sources, 'TICKETS.md', 'ISSUES.md', 'SPECS.md', 'implementation-order.md', 'docs/verification']
  // Unknown commands and root contracts bind the whole checkout.
  return undefined
}

export function relevantInventory(files, inputs) {
  if (!inputs) return files
  return Object.fromEntries(Object.entries(files).filter(([path]) =>
    /(?:^|\/)(?:[^/]*lock[^/]*|[^/]*config[^/]*|package\.json|\.npmrc|\.nvmrc|\.env[^/]*)$/i.test(path) ||
    inputs.some(root => path === root || path.startsWith(`${root}/`))))
}

export function inventoryDigest(files, inputs) {
  return createHash('sha256').update(JSON.stringify(Object.entries(relevantInventory(files, inputs)).sort(([a], [b]) => a.localeCompare(b)))).digest('hex')
}
