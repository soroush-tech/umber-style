import { configDefaults, coverageConfigDefaults, defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    globals: true,
    // The build runs in Node; a test of the run time says so with `@vitest-environment jsdom`.
    environment: 'node',
    exclude: [...configDefaults.exclude, 'src/**/*.browser.test.{ts,tsx}'],
    // The integration tests run whole builds.
    testTimeout: 60_000,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      include: ['src/**/*.{ts,tsx}'],
      // A test helper, run by the tests that import it.
      exclude: [...coverageConfigDefaults.exclude, 'src/**/vitest.*.ts'],
      thresholds: { 100: true },
    },
  },
})
