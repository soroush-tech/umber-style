// @vitest-environment node
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { resetForTests } from './testing'
import * as react from './index'
import * as reactNative from '@umber-style/react-native'
import * as vue from '@umber-style/vue'

// The default style of the umbrella has no `Theme` of its own here: the theme is given as it comes.
const theme = { palette: { primary: '#1b5fd1' }, space: [0, 4, 8] } as never

describe('one configure for every binding of the program', () => {
  it('gives React, Vue and React Native the prefix and the serverTheme of one call', () => {
    reactNative.configure({ prefix: 'shared', serverTheme: theme })
    expect(react.getEngine().cache.prefix).toBe('shared')
    expect(vue.getEngine().cache.prefix).toBe('shared')
    expect(react.getEngine().givenTheme).toBe(theme)
    expect(vue.getEngine().givenTheme).toBe(theme)
    const Probe = () =>
      createElement(
        'i',
        null,
        (reactNative.useTheme() as unknown as { palette: { primary: string } }).palette.primary
      )
    expect(renderToString(createElement(Probe))).toContain('#1b5fd1')
  })

  it('is a no-op when a second binding repeats the call, and throws for other options', () => {
    react.configure({ prefix: 'twice', serverTheme: theme })
    expect(() => vue.configure({ prefix: 'twice', serverTheme: theme })).not.toThrow()
    expect(() => reactNative.configure({ prefix: 'other' })).toThrow(
      'configure was already called.'
    )
  })

  it('forgets it all after resetForTests, so the next call applies', () => {
    react.configure({ prefix: 'before' })
    expect(vue.getEngine().cache.prefix).toBe('before')
    resetForTests()
    vue.configure({ prefix: 'after' })
    expect(react.getEngine().cache.prefix).toBe('after')
  })
})
