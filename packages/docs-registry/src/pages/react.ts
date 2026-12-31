import { page, type DocsPage } from './page'

export const reactPages: readonly DocsPage[] = [
  page(
    'react',
    'configure',
    { '.': ['configure', 'getEngine', 'createDefaultStyle', 'DefaultStyleOptions'] },
    { isLive: false }
  ),
  page('react', 'createStyle', {
    '.': [
      'createStyle',
      'bindEngine',
      'StyleOptions',
      'ServerStyleOptions',
      'Style',
      'WebStyle',
      'ServerStyle',
      'Theme',
    ],
  }),
  page('react', 'styled', {
    '.': [
      'styled',
      'Styled',
      'StyledCall',
      'StyledTags',
      'StyledFactory',
      'CreateStyled',
      'CreateStyledComponent',
      'StyledComponent',
      'StyledStatics',
      'StyledOptions',
      'FilteringStyledOptions',
      'PropsOf',
      'StyleProp',
      'SheetStyleProp',
      'Interpolation',
    ],
  }),
  page('react', 'StyleSheet', { '.': ['StyleSheet', 'useStyle', 'apply', 'SheetDefinition'] }),
  page('react', 'withTheme', {
    '.': ['withTheme', 'withStyle', 'WrappedComponent', 'StyleWrapper'],
  }),
  page('react', 'css', { '.': ['css', 'CssFunction'] }),
  page('react', 'ThemeProvider', {
    '.': [
      'ThemeProvider',
      'useTheme',
      'readTheme',
      'ThemeContext',
      'themeClass',
      'ThemeProviderProps',
      'WebThemeProviderProps',
      'ThemeSetProviderProps',
      'WebThemeSetProviderProps',
      'ThemeSet',
    ],
  }),
  page('react', 'useSwitchTheme', {
    '.': [
      'useSwitchTheme',
      'useSelectTheme',
      'SwitchThemeName',
      'SwitchThemeResult',
      'SelectThemeResult',
    ],
  }),
  page('react', 'ThemeScope', { '.': ['ThemeScope', 'useThemeClass', 'ThemeScopeProps'] }),
  page('react', 'ThemeScript', { '.': ['ThemeScript', 'ThemeScriptProps'] }, { isLive: false }),
  page('react', 'when', { '.': ['when', 'whenScheme'] }),
  page('react', 'Global', { '.': ['Global', 'GlobalProps'] }),
  page('react', 'Direction', { '.': ['Direction', 'DirectionProps'] }),
  page('react', 'useMediaQuery', { '.': ['useMediaQuery', 'MediaQueryOptions'] }),
  page('react', 'useStyleValue', { '.': ['useStyleValue', 'StyleValueHook', 'StyleValueSetter'] }),
  page('react', 'CacheProvider', { '.': ['CacheProvider', 'useCache', 'CacheProviderProps'] }),
  page(
    'react',
    'next',
    { './next': ['StyleRegistry', 'StyleRegistryProps', 'UmberCache'] },
    { isLive: false }
  ),
]
