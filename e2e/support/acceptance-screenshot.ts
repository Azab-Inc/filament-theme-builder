import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

import type { Page } from '@playwright/test'
import type { AcceptanceScreenshotMetadata, AcceptanceScreenshotOptions } from './acceptance-screenshot.model'

export async function captureAcceptanceScreenshot(page: Page, options: AcceptanceScreenshotOptions): Promise<void> {
  const safeIssue: string = sanitizePathPart(options.issue, 'issue')
  const safeViewport: string = sanitizePathPart(options.viewport, 'viewport')
  const safeMode: string = sanitizePathPart(options.mode, 'mode')
  const directory: string = resolve(acceptanceScreenshotRoot(), safeIssue)
  const stem: string = `${safeIssue}-${safeViewport}-${safeMode}`
  const metadata: AcceptanceScreenshotMetadata = {
    ...options,
    issue: safeIssue,
    viewport: safeViewport,
    mode: safeMode,
    sourceIdentity: sanitizeMetadata(options.sourceIdentity),
    capturedAt: new Date().toISOString(),
  }
  mkdirSync(directory, { recursive: true })
  await page.screenshot({ path: resolve(directory, `${stem}.png`), fullPage: false })
  writeFileSync(resolve(directory, `${stem}.json`), `${JSON.stringify({ ...metadata, gitHead: sourceIdentity() }, null, 2)}\n`, { mode: 0o600 })
}

function acceptanceScreenshotRoot(): string {
  const gitPath: string = execFileSync('git', ['rev-parse', '--git-path', 'ftb-acceptance-screenshots'], { cwd: process.cwd(), encoding: 'utf8' }).trim()
  return resolve(process.cwd(), gitPath)
}

function sanitizePathPart(value: string, name: string): string {
  if (value.split(/[\\/]/).some((segment: string): boolean => segment === '.' || segment === '..')) throw new Error(`${name} must not contain dot path components`)
  return value.replace(/[^a-z0-9._-]/gi, '-').slice(0, 80)
}

function sanitizeMetadata(value: string): string {
  return value.replace(/[^a-z0-9._:/-]/gi, '_').slice(0, 200)
}

function sourceIdentity(): string {
  try { return execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim() } catch { return 'worktree-unknown' }
}
