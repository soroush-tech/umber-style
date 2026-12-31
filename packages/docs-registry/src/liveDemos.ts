// The vitest plugin of the live demos: `<Name>.demo.mdx?live` as a module. See liveDemos.md.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

/**
 * A vite plugin: `<Name>.demo.mdx?live` is the fenced block marked `live` of the demo page
 * `<Name>.demo.mdx` of `folder`, as a module. The id ends in `.tsx` so that it is compiled as one.
 */
export function liveDemos(folder: string) {
  return {
    name: 'umber-live-demos',
    enforce: 'pre' as const,
    resolveId(id: string) {
      const name = /([\w-]+\.demo\.mdx)\?live$/.exec(id)?.[1]
      return name ? resolve(folder, `${name}.tsx`) : null
    },
    load(id: string) {
      if (!id.endsWith('.demo.mdx.tsx')) return null
      const page = readFileSync(id.slice(0, -'.tsx'.length), 'utf8')
      return /^```tsx? live\r?\n([\s\S]*?)^```/m.exec(page)![1]!
    },
  }
}
