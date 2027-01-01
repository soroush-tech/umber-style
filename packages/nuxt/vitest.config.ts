import { fileURLToPath } from 'node:url'
import { coverageConfigDefaults, defineConfig } from 'vitest/config'

const stub = (name: string): string => fileURLToPath(new URL(`src/${name}`, import.meta.url))

export default defineConfig({
  // The build of an app writes `import.meta.server` as true or false; here a test says which side it is.
  plugins: [
    {
      name: 'umber-test:side',
      transform: (code: string, id: string) =>
        id.includes('/src/runtime/')
          ? { code: code.replaceAll('import.meta.server', 'globalThis.isServerRender'), map: null }
          : undefined,
    },
  ],
  resolve: {
    // What the build of an app makes: a test says what each one holds.
    alias: {
      '#build/umber-options.mjs': stub('vitest.options.ts'),
      '#umber/setup': stub('vitest.setup.ts'),
      'virtual:umber-nuxt/left-out': stub('vitest.leftOut.ts'),
    },
  },
  test: {
    globals: true,
    environment: 'node',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      include: ['src/**/*.{ts,tsx}'],
      // What a test loads in place of the modules that the build of an app makes.
      exclude: [...coverageConfigDefaults.exclude, 'src/**/vitest.*.ts', 'src/**/*.d.ts'],
      thresholds: { 100: true },
    },
  },
})
