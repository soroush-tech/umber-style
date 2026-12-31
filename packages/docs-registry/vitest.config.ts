import { join } from 'node:path'
import { coverageConfigDefaults, defineConfig } from 'vitest/config'
import { liveDemos } from './src/liveDemos'

export default defineConfig({
  plugins: [liveDemos(join(import.meta.dirname, 'demo-fixtures'))],
  test: {
    globals: true,
    environment: 'node',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      include: ['src/**/*.ts'],
      exclude: [...coverageConfigDefaults.exclude, '**/*.demo.mdx.tsx'],
      thresholds: { 100: true },
    },
  },
})
