import { fileURLToPath } from 'node:url'
import { mergeConfig, defineConfig, configDefaults } from 'vitest/config'
import viteConfig from './vite.config.ts'

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      exclude: [...configDefaults.exclude, 'e2e/**', 'scripts/**'],
      maxWorkers: 2,
      // Keep Vitest's 5s default so slow tests remain visible. Heavy full-App
      // editor-mount suites opt into a 20s suite timeout in their own spec files.
      root: fileURLToPath(new URL('./', import.meta.url)),
    },
  }),
)
