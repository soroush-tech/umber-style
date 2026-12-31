import * as entry from './index'

describe('the entry of @umber-style/vue', () => {
  it('exports the default style and createStyle', () => {
    for (const name of [
      'styled',
      'ThemeProvider',
      'ThemeScope',
      'useThemeClass',
      'useTheme',
      'useCache',
      'StyleSheet',
      'useStyle',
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
      'at',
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
    ]) {
      expect(entry).toHaveProperty(name)
    }
    expect(String(entry.alpha('red', 0.5))).toBe('color-mix(in srgb, red 50%, transparent)')
    expect(entry.multiply('var(--x)', 2)).toBe('calc(var(--x) * 2)')
    expect(entry.at('&:hover', null)).toEqual({ '&:hover': null })
  })

  it('configures the default engine once, before it is used', () => {
    entry.configure({ prefix: 'idx' })
    expect(entry.getEngine().cache.prefix).toBe('idx')
    expect(() => entry.configure({ prefix: 'again' })).toThrow()
  })
})
