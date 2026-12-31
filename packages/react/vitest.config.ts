import { join } from 'node:path'
import { coverageConfigDefaults, defineConfig } from 'vitest/config'
import { liveDemos } from '../docs-registry/src/liveDemos'

export default defineConfig({
  plugins: [liveDemos(join(import.meta.dirname, 'src'))],
  test: {
    globals: true,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      include: ['src/**/*.{ts,tsx}'],
      // A test helper, run by the tests that import it and by its own; and the demos of the .demo.mdx
      // pages, which are not source files.
      exclude: [...coverageConfigDefaults.exclude, 'src/**/vitest.*.ts', '**/*.demo.mdx.tsx'],
      thresholds: { 100: true },
    },
    projects: [
      {
        // The client build, and the code that is not specific to a build.
        extends: true,
        test: {
          name: 'client',
          environment: 'jsdom',
          setupFiles: ['./vitest.reset.ts'],
          include: ['src/**/*.test.{ts,tsx}'],
          exclude: ['src/**/*.server.test.{ts,tsx}', 'src/**/*.browser.test.{ts,tsx}'],
        },
      },
      {
        // The server build, with the `react-server` condition: `react` resolves to its server
        // build, where hooks do not exist and `cache` is real. It must be inlined, or Node resolves it.
        extends: true,
        resolve: { conditions: ['react-server'] },
        ssr: { resolve: { conditions: ['react-server'], externalConditions: ['react-server'] } },
        test: {
          name: 'server',
          environment: 'node',
          include: ['src/**/*.server.test.{ts,tsx}'],
          setupFiles: ['./vitest.reset.ts', 'src/vitest.clientReferences.ts'],
          server: { deps: { inline: [/react/] } },
        },
      },
    ],
  },
})
