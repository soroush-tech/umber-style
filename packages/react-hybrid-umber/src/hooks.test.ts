// @vitest-environment node
// Every hook of motion for this platform has a path of its own, `react-hybrid-umber/motion/hooks/<hook>`: a hook
// that motion gains and that has no file fails here (#267).
import { readdirSync } from 'node:fs'
import * as all from '@umber-style/motion/react-hybrid'

const files = readdirSync(new URL('./hooks', import.meta.url))
  .filter((file) => file.endsWith('.ts'))
  .map((file) => file.slice(0, -3))

describe('the path of each hook', () => {
  it('there is a file for each hook that the entry of motion exports, and for no other name', () => {
    expect(files.sort()).toEqual(
      Object.keys(all)
        .filter((name) => /^use[A-Z]/.test(name))
        .sort()
    )
  })

  it.each(files)('%s exports that hook by name, and nothing else at run time', async (hook) => {
    const own = (await import(`./hooks/${hook}.ts`)) as Record<string, unknown>
    expect(Object.keys(own)).toEqual([hook])
    const source = (
      hook === 'useLayoutTransition' ? await import('@umber-style/motion/react-hybrid/layout') : all
    ) as Record<string, unknown>
    expect(own[hook]).toBe(source[hook])
  })
})
