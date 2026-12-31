// The examples of the reference pages (`*.docs.md`), one region each.
import { configure, getEngine } from '@umber-style/react'
import { resetForTests } from '@umber-style/core/testing'
import { umber } from './index'
import { compiled, type CompiledStyles, leaveOut } from './runtime'

beforeEach(() => resetForTests())

describe('the examples of the reference pages', () => {
  it('umber', () => {
    // ex umber
    // The plugins of vite.config.ts.
    const plugins = [umber({ packages: ['@acme/*'] })]
    // end

    expect(plugins[0]?.name).toBe('umber-style:react')
  })

  it('runtime', () => {
    // ex runtime
    configure({ plugins: [compiled()] })

    // On a server, once, at its start: the content of .vite/umber.json, and the files that every page links.
    const styles: CompiledStyles = {
      'assets/index.css': { classes: [], keyframes: [], variables: [] },
    }
    leaveOut(styles, ['assets/index.css'])
    // end

    expect(getEngine().cache.prefix).toBeTruthy()
  })
})
