import { defineConfig } from 'vitest/config'

// The unit tests are of the pure functions of the report. The app itself runs on a device, not here.
export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      include: ['src/report/**/*.ts'],
      thresholds: { 100: true },
    },
  },
})
