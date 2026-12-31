import * as entry from './index'

describe('the entry of @umber-style/react', () => {
  it('exports the default style, createStyle and alpha', () => {
    for (const name of [
      'styled',
      'ThemeProvider',
      'ThemeScope',
      'useThemeClass',
      'ThemeContext',
      'useTheme',
      'useCache',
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
      'CacheProvider',
      'ThemeScript',
      'themeScript',
      'themeAttributes',
      'useSwitchTheme',
      'useSelectTheme',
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
    ]) {
      expect(entry).toHaveProperty(name)
    }
    expect(String(entry.alpha('red', 0.5))).toBe('color-mix(in srgb, red 50%, transparent)')
    expect(entry.multiply('var(--x)', 2)).toBe('calc(var(--x) * 2)')
  })

  it('configures the default engine once, before it is used', () => {
    entry.configure({
      prefix: 'idx',
      theme: { palette: { primary: 'red', onPrimary: 'white' }, space: [0, 4] },
    })
    expect(entry.getEngine().cache.prefix).toBe('idx')
    expect(() => entry.configure({ prefix: 'again' })).toThrow()
  })
})
