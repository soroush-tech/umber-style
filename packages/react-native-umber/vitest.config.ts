import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vitest/config'

const standIn = fileURLToPath(new URL('../react-hybrid/vitest.react-native.ts', import.meta.url))
/** A file of the animation library or of its worklets runtime, in the store of pnpm. */
const LIBRARY_FILE = /[\\/]node_modules[\\/].*react-native-(?:reanimated|worklets)[\\/]/

/**
 * Where the platform and the animation library resolve, as in the tests of the React Native binding: the
 * platform is a stand-in, for the library's own code too, and the library is its official mock.
 */
const platform: Plugin = {
  name: 'platform',
  enforce: 'pre',
  async resolveId(source, importer) {
    const isLibrary = importer !== undefined && LIBRARY_FILE.test(importer)
    if (source === 'react-native') return standIn
    if (source === 'react-native-reanimated' && !isLibrary) {
      return this.resolve('react-native-reanimated/src/mock', importer, { skipSelf: true })
    }
    if (!isLibrary || source.startsWith('.')) return null
    return (await this.resolve(source, importer, { skipSelf: true })) ?? standIn
  },
}

export default defineConfig({
  plugins: [platform],
  test: {
    globals: true,
    environment: 'jsdom',
    // The library's globals: `__DEV__`, which its bundler defines, and `matchMedia`, which jsdom lacks.
    setupFiles: ['../react-native/vitest.setup.ts'],
    // The library ships TypeScript source: it is compiled with the tests, not loaded by Node.
    server: { deps: { inline: [/react-native-(?:reanimated|worklets)/] } },
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      include: ['src/**/*.{ts,tsx}'],
      thresholds: { 100: true },
    },
  },
})
