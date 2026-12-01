import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vitest/config'

const standIn = fileURLToPath(new URL('./vitest.react-native.ts', import.meta.url))

/** The platform of React Native resolves to a stand-in in the tests: Node cannot load it. */
const platform: Plugin = {
  name: 'platform',
  enforce: 'pre',
  resolveId: (source) => (source === 'react-native' ? standIn : null),
}

export default defineConfig({
  plugins: [platform],
  test: {
    globals: true,
    environment: 'node',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      include: ['src/**/*.{ts,tsx}'],
      thresholds: { 100: true },
    },
  },
})
