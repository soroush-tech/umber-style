import { join } from 'node:path'
import { coverageConfigDefaults, defineConfig } from 'vitest/config'
import { liveDemos } from '../docs-registry/src/liveDemos'

export default defineConfig({
  plugins: [liveDemos(join(import.meta.dirname, 'src'))],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./vitest.reset.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      include: ['src/**/*.{ts,tsx}'],
      // The demos of the .demo.mdx pages are not source files.
      exclude: [...coverageConfigDefaults.exclude, '**/*.demo.mdx.tsx', '**/vitest.choices.ts'],
      thresholds: { 100: true },
    },
  },
})
