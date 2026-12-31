import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { configDefaults, coverageConfigDefaults, defineConfig } from 'vitest/config'

/**
 * `<Name>.demo.mdx?live`, imported by demos.docs.test.ts: the fenced block marked `live` of a demo page,
 * as a module. The id ends in `.tsx` so that it is compiled as one.
 */
const liveDemos = {
  name: 'umber-live-demos',
  enforce: 'pre' as const,
  resolveId(id: string) {
    const name = /([\w-]+\.demo\.mdx)\?live$/.exec(id)?.[1]
    return name ? resolve(import.meta.dirname, 'src', `${name}.tsx`) : null
  },
  load(id: string) {
    if (!id.endsWith('.demo.mdx.tsx')) return null
    const page = readFileSync(id.slice(0, -'.tsx'.length), 'utf8')
    return /^```tsx? live\r?\n([\s\S]*?)^```/m.exec(page)![1]
  },
}

export default defineConfig({
  plugins: [liveDemos],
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
