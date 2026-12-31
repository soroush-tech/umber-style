import { page, type DocsPage } from './page'

export const vuePages: readonly DocsPage[] = [
  page(
    'vue',
    'configure',
    { '.': ['configure', 'getEngine', 'createDefaultStyle', 'DefaultStyleOptions', 'Theme'] },
    { isLive: false }
  ),
  page('vue', 'createStyle', { '.': ['createStyle', 'bindEngine', 'StyleOptions', 'Style'] }),
  page('vue', 'styled', {
    '.': [
      'styled',
      'Styled',
      'StyledTags',
      'StyledFactory',
      'CreateStyled',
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
  page('vue', 'StyleSheet', { '.': ['StyleSheet', 'useStyle', 'apply', 'Sheet'] }),
  page('vue', 'css', { '.': ['css', 'CssFunction'] }),
  page('vue', 'ThemeProvider', {
    '.': [
      'ThemeProvider',
      'useTheme',
      'themeClass',
      'ThemeProviderProps',
      'ThemeSetProviderProps',
      'ThemeSet',
    ],
  }),
  page('vue', 'useSwitchTheme', {
    '.': [
      'useSwitchTheme',
      'useSelectTheme',
      'SwitchThemeName',
      'SwitchThemeResult',
      'SelectThemeResult',
    ],
  }),
  page('vue', 'ThemeScope', { '.': ['ThemeScope', 'useThemeClass'] }),
  page('vue', 'ThemeScript', { '.': ['ThemeScript'] }, { isLive: false }),
  page('vue', 'when', { '.': ['when', 'whenScheme'] }),
  page('vue', 'Global', { '.': ['Global', 'GlobalProps', 'keyframes', 'globalStyles'] }),
  page('vue', 'Direction', { '.': ['Direction', 'DirectionProps'] }),
  page('vue', 'useStyleValue', { '.': ['useStyleValue', 'StyleValueRef'] }),
  page('vue', 'CacheProvider', { '.': ['CacheProvider', 'useCache'] }),
]
