import { lstatSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const sourcePath = resolve(root, 'builder/src/registry/filament-padding-targets.json')
const packagedPath = resolve(root, 'demo/resources/theme-registry/filament-padding-targets.json')

export function paddingCatalogPaths(projectRoot = root) {
  return {
    source: resolve(projectRoot, 'builder/src/registry/filament-padding-targets.json'),
    packaged: resolve(projectRoot, 'demo/resources/theme-registry/filament-padding-targets.json'),
  }
}

export function checkPaddingCatalogParity(projectRoot = root) {
  const paths = paddingCatalogPaths(projectRoot)
  const source = readFileSync(paths.source)
  const packagedStat = lstatSync(paths.packaged)
  if (packagedStat.isSymbolicLink()) throw new Error('packaged padding catalog must be a regular file, not a symlink')
  const packaged = readFileSync(paths.packaged)
  if (!source.equals(packaged)) throw new Error('packaged padding catalog differs from builder source; run npm run padding:sync')
  return { ok: true, source: paths.source, packaged: paths.packaged, bytes: source.byteLength }
}

export function regeneratePaddingCatalog(projectRoot = root) {
  const paths = paddingCatalogPaths(projectRoot)
  const source = readFileSync(paths.source)
  writeFileSync(paths.packaged, source)
  return checkPaddingCatalogParity(projectRoot)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const result = process.argv.includes('--sync') ? regeneratePaddingCatalog() : checkPaddingCatalogParity()
    console.log(JSON.stringify(result))
  } catch (error) {
    console.error(`padding-catalog: ${error instanceof Error ? error.message : String(error)}`)
    process.exitCode = 1
  }
}
