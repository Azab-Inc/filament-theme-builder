import { copyFileSync, existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = resolve(fileURLToPath(new URL('../..', import.meta.url)))
const workspacePackageName = 'filament-theme-builder-workspace'

function isWorkspaceRoot(root) {
  const packagePath = resolve(root, 'package.json')
  if (!existsSync(packagePath)) return false
  try {
    return JSON.parse(readFileSync(packagePath, 'utf8'))?.name === workspacePackageName
  } catch {
    return false
  }
}

export function checkCoverageManifestCopy({ root = projectRoot, builderRoot = resolve(root, 'builder') } = {}) {
  const generated = resolve(builderRoot, 'src/registry/coverage-manifest.md')
  if (!isWorkspaceRoot(root)) {
    // Packaged builder-only builds ship the generated manifest without the workspace COVERAGE.md;
    // canonical-vs-generated parity is checked by monorepo build gates before packaging.
    if (!existsSync(generated)) {
      throw new Error(`Missing generated coverage manifest: ${generated}. Packaged builder-only builds require the generated artifact; monorepo gates verify canonical provenance.`)
    }
    return
  }
  const canonical = resolve(root, 'COVERAGE.md')
  if (!existsSync(canonical)) throw new Error(`Missing canonical manifest: ${canonical}`)
  if (!existsSync(generated) || readFileSync(generated, 'utf8') !== readFileSync(canonical, 'utf8')) {
    throw new Error('Coverage manifest copy is out of date. Run: node builder/scripts/sync-coverage-manifest.mjs')
  }
}

export function syncCoverageManifestCopy({ root = projectRoot, builderRoot = resolve(root, 'builder') } = {}) {
  const canonical = resolve(root, 'COVERAGE.md')
  const generated = resolve(builderRoot, 'src/registry/coverage-manifest.md')
  if (!existsSync(canonical)) throw new Error(`Missing canonical manifest: ${canonical}`)
  copyFileSync(canonical, generated)
}

if (process.argv[1] && new URL(import.meta.url).pathname === process.argv[1]) {
  const check = process.argv.includes('--check')
  try {
    if (check) {
      checkCoverageManifestCopy()
      console.log('Coverage manifest copy matches COVERAGE.md.')
    } else {
      syncCoverageManifestCopy()
      console.log('Synced COVERAGE.md to builder/src/registry/coverage-manifest.md.')
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error))
    process.exitCode = 1
  }
}
