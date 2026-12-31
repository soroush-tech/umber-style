import { join } from 'node:path'
import { configDefaults, coverageConfigDefaults, defineConfig } from 'vitest/config'
import { liveDemos } from '../docs-registry/src/liveDemos'

export default defineConfig({
  plugins: [liveDemos(join(import.meta.dirname, 'src'))],
  test: {
    globals: true,
    // The real-browser tier has its own config: vitest.browser.config.ts.
    exclude: [...configDefaults.exclude, '**/*.browser.test.*'],
    environment: 'node',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      include: ['src/**/*.{ts,tsx}'],
      // The demos of the .demo.mdx pages: they are not source files.
      exclude: [...coverageConfigDefaults.exclude, '**/*.demo.mdx.tsx'],
      thresholds: { 100: true },
    },
  },
})
