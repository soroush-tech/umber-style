import { createDefaultStyle } from './defaultStyle.server'

// "A library that wraps the engine" in docs/react.md, for server components: the theme it gives is the one
// they read.
const lightTheme = { palette: { primary: '#1b5fd1', onPrimary: '#ffffff' }, space: [0, 4, 8] }

describe('a library that configures the default style from a function, in server components', () => {
  it('gives the theme that a server component reads, on the first call only', () => {
    const { configure, getEngine, useTheme } = createDefaultStyle()
    let isConfigured = false
    function setUpEngine(): void {
      if (isConfigured) return
      isConfigured = true
      configure({ prefix: 'soroush', serverTheme: lightTheme })
    }
    setUpEngine()
    setUpEngine()
    expect(getEngine().cache.prefix).toBe('soroush')
    expect(useTheme()).toBe(lightTheme)
  })
})
