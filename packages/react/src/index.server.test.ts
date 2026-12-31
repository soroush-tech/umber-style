import * as entry from './index.server'

describe('the server entry of @umber-style/react', () => {
  it('exports the default style, createStyle and alpha, and useTheme with readTheme, the same function', () => {
    for (const name of [
      'styled',
      'ThemeProvider',
      'useTheme',
      'useCache',
      'readTheme',
      'StyleSheet',
      'useStyle',
      'withTheme',
      'withStyle',
      'apply',
      'css',
      'themeClass',
      'when',
      'whenScheme',
      'keyframes',
      'globalStyles',
      'Global',
      'Direction',
      'getEngine',
      'configure',
      'createStyle',
      'alpha',
      'multiply',
      'divide',
      'add',
      'subtract',
      'createCache',
      'variable',
      'fallback',
      'val',
      'asIs',
      'defineTheme',
      'negate',
      'rem',
      'px',
      'ms',
      's',
      'deg',
      'turn',
      'em',
      'at',
      'ThemeScript',
      'themeScript',
      'themeAttributes',
    ]) {
      expect(entry).toHaveProperty(name)
    }
    expect(entry).not.toHaveProperty('ThemeContext')
    expect(entry.readTheme).toBe(entry.useTheme)
  })

  it('exports the six hooks and components that need the client as client modules, loaded here with the server build of React', () => {
    for (const name of [
      'useMediaQuery',
      'useSwitchTheme',
      'useSelectTheme',
      'CacheProvider',
      'ThemeScope',
      'useThemeClass',
    ] as const) {
      expect(entry[name], name).toBeTypeOf('function')
    }
  })

  it('configures the default engine once, before it is used', () => {
    entry.configure({
      prefix: 'srv',
      theme: { palette: { primary: 'red', onPrimary: 'white' }, space: [0, 4] },
    })
    expect(entry.getEngine().cache.prefix).toBe('srv')
    expect(() => entry.configure({ prefix: 'again' })).toThrow()
  })
})
