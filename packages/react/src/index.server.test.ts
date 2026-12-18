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
      'at',
      'ThemeScript',
      'themeScript',
    ]) {
      expect(entry).toHaveProperty(name)
    }
    for (const name of ['ThemeScope', 'useThemeClass', 'ThemeContext', 'useSwitchTheme']) {
      expect(entry).not.toHaveProperty(name)
    }
    expect(entry.readTheme).toBe(entry.useTheme)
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
