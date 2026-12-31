import { page, type DocsPage } from './page'

export const reactPages: readonly DocsPage[] = [
  page(
    'react',
    'configure',
    { '.': ['configure', 'getEngine', 'createDefaultStyle', 'DefaultStyleOptions'] },
    { isLive: false, also: { 'react-hybrid': { '.': ['DefaultStyleOptions'] } } }
  ),
  page(
    'react',
    'createStyle',
    {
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
    },
    {
      also: {
        styled: { '.': ['Theme'] },
        'react-hybrid': { '.': ['StyleOptions', 'Theme'] },
      },
    }
  ),
  page(
    'react',
    'styled',
    {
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
    },
    {
      also: {
        styled: {
          '.': [
            'Interpolation',
            'Styled',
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
          ],
        },
        'react-hybrid': { '.': ['StyledOptions'] },
      },
    }
  ),
  page('react', 'StyleSheet', { '.': ['StyleSheet', 'useStyle', 'apply', 'SheetDefinition'] }),
  page(
    'react',
    'withTheme',
    { '.': ['withTheme', 'withStyle', 'WrappedComponent', 'StyleWrapper'] },
    { also: { 'react-hybrid': { '.': ['StyleWrapper', 'WrappedComponent'] } } }
  ),
  page('react', 'css', { '.': ['css', 'CssFunction'] }),
  page(
    'react',
    'ThemeProvider',
    {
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
    },
    { also: { 'react-hybrid': { '.': ['ThemeProviderProps', 'ThemeSetProviderProps'] } } }
  ),
  page(
    'react',
    'useSwitchTheme',
    {
      '.': [
        'useSwitchTheme',
        'useSelectTheme',
        'SwitchThemeName',
        'SwitchThemeResult',
        'SelectThemeResult',
      ],
    },
    {
      also: {
        'react-hybrid': { '.': ['SelectThemeResult', 'SwitchThemeResult', 'SwitchThemeName'] },
      },
    }
  ),
  page(
    'react',
    'ThemeScope',
    { '.': ['ThemeScope', 'useThemeClass', 'ThemeScopeProps'] },
    { also: { 'react-hybrid': { '.': ['ThemeScopeProps'] } } }
  ),
  page(
    'react',
    'ThemeScript',
    { '.': ['ThemeScript', 'ThemeScriptProps'] },
    { isLive: false, also: { 'react-hybrid': { '.': ['ThemeScriptProps'] } } }
  ),
  page('react', 'when', { '.': ['when', 'whenScheme'] }),
  page(
    'react',
    'Global',
    { '.': ['Global', 'GlobalProps'] },
    { also: { 'react-hybrid': { '.': ['GlobalProps'] } } }
  ),
  page(
    'react',
    'Direction',
    { '.': ['Direction', 'DirectionProps'] },
    { also: { 'react-hybrid': { '.': ['DirectionProps'] } } }
  ),
  page('react', 'useMediaQuery', { '.': ['useMediaQuery', 'MediaQueryOptions'] }),
  page('react', 'useStyleValue', { '.': ['useStyleValue', 'StyleValueHook', 'StyleValueSetter'] }),
  page(
    'react',
    'CacheProvider',
    { '.': ['CacheProvider', 'useCache', 'CacheProviderProps'] },
    { also: { 'react-hybrid': { '.': ['CacheProviderProps'] } } }
  ),
  page(
    'react',
    'next',
    { './next': ['StyleRegistry', 'StyleRegistryProps', 'UmberCache'] },
    { isLive: false }
  ),
]
