import { join } from 'node:path'
import { configDefaults, coverageConfigDefaults, defineConfig } from 'vitest/config'
import { liveDemos } from '../docs-registry/src/liveDemos'

export default defineConfig({
  plugins: [liveDemos(join(import.meta.dirname, 'src'))],
  test: {
    globals: true,
    environment: 'jsdom',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      include: ['src/**/*.{ts,tsx}'],
      // The demos of the .demo.mdx pages: they are not source files.
      exclude: [...coverageConfigDefaults.exclude, '**/*.demo.mdx.tsx'],
      thresholds: { 100: true },
    },
    projects: [
      {
        // Every test, outside production: a DOM sheet writes its rules as text.
        extends: true,
        test: {
          name: 'text',
          // The real-browser tier has its own config: vitest.browser.config.ts.
          exclude: [...configDefaults.exclude, '**/*.browser.test.*'],
        },
      },
      {
        // The tests of what a cache writes to a document, again as in production, where a DOM sheet
        // writes with insertRule: each behaviour holds in both ways of writing.
        extends: true,
        test: {
          name: 'insertRule',
          include: ['src/cache/cache*.test.ts', 'src/engine/createEngine*.test.ts'],
          env: { NODE_ENV: 'production' },
        },
      },
    ],
  },
})
