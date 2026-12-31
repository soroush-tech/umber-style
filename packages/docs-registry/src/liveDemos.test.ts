import { join, resolve } from 'node:path'
import { liveDemos } from './liveDemos'

const folder = join(import.meta.dirname, '../demo-fixtures')
const plugin = liveDemos(folder)

describe('liveDemos', () => {
  it('resolves the live query of a demo page to a module of the folder', () => {
    expect(plugin.resolveId('./Counter.demo.mdx?live')).toBe(
      resolve(folder, 'Counter.demo.mdx.tsx')
    )
    expect(plugin.resolveId('./Counter.demo.mdx')).toBeNull()
  })

  it('loads the live block of the page, and no other module', () => {
    expect(plugin.load(resolve(folder, 'Counter.demo.mdx.tsx'))).toContain('function Demo()')
    expect(plugin.load(resolve(folder, 'Counter.tsx'))).toBeNull()
  })
})
