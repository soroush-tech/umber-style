import { page, type DocsPage } from './page'

export const reactNativePages: readonly DocsPage[] = [
  page(
    'react-native',
    'configure',
    {
      '.': [
        'configure',
        'createDefaultStyle',
        'DefaultStyleOptions',
        'Theme',
        'NativePlugin',
        'NativePluginContext',
        'NativeDirection',
      ],
    },
    { isLive: false }
  ),
  page(
    'react-native',
    'createStyle',
    { '.': ['createStyle', 'StyleOptions', 'NativeStyle'] },
    { isLive: false }
  ),
  page(
    'react-native',
    'styled',
    {
      '.': [
        'styled',
        'Styled',
        'StyledComponent',
        'StyledOptions',
        'StateProps',
        'StyleProp',
        'SheetStyleProp',
        'NativeLiveStyleObject',
        'NativeElementStyle',
        'NativeStyleObject',
        'NativeMotionStyle',
        'NativeStyleFunction',
        'NativeStyleResult',
        'NativeStyleInput',
        'NativeTheme',
        'NativeLength',
      ],
    },
    { isLive: false, also: { 'react-hybrid': { '.': ['StateProps', 'NativeStyleObject'] } } }
  ),
  page(
    'react-native',
    'StyleSheet',
    {
      '.': [
        'StyleSheet',
        'useStyle',
        'apply',
        'SheetDefinition',
        'NativeStyleSheet',
        'NativeObjectSheet',
        'NativeSheetInput',
        'NativeSheetStyles',
        'NativeSheetEntry',
        'NativeSheetMark',
      ],
    },
    { isLive: false, also: { 'react-hybrid': { '.': ['NativeSheetEntry'] } } }
  ),
  page(
    'react-native',
    'withTheme',
    { '.': ['withTheme', 'withStyle', 'WrappedComponent', 'StyleWrapper'] },
    { isLive: false }
  ),
  page(
    'react-native',
    'css',
    { '.': ['css', 'NativeCssArgument', 'NativeCssFunction'] },
    { isLive: false }
  ),
  page(
    'react-native',
    'ThemeProvider',
    {
      '.': [
        'ThemeProvider',
        'useTheme',
        'ThemeContext',
        'themeClass',
        'ThemeProviderProps',
        'ThemeSetProviderProps',
        'ThemeSet',
      ],
    },
    { isLive: false }
  ),
  page(
    'react-native',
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
    { isLive: false }
  ),
  page(
    'react-native',
    'ThemeScope',
    { '.': ['ThemeScope', 'useThemeClass', 'ThemeScopeProps'] },
    { isLive: false }
  ),
  page('react-native', 'when', { '.': ['when', 'whenScheme'] }, { isLive: false }),
  page('react-native', 'at', { '.': ['at'] }, { isLive: false }),
  page(
    'react-native',
    'Global',
    { '.': ['Global', 'GlobalProps', 'keyframes', 'globalStyles'] },
    { isLive: false }
  ),
  page('react-native', 'Direction', { '.': ['Direction', 'DirectionProps'] }, { isLive: false }),
  page(
    'react-native',
    'useMediaQuery',
    { '.': ['useMediaQuery', 'MediaQueryOptions'] },
    { isLive: false, also: { 'react-hybrid': { '.': ['MediaQueryOptions'] } } }
  ),
  page(
    'react-native',
    'useStyleValue',
    { '.': ['useStyleValue', 'UseStyleValue', 'NativeStyleValue'] },
    { isLive: false }
  ),
  page(
    'react-native',
    'CacheProvider',
    { '.': ['CacheProvider', 'CacheProviderProps'] },
    { isLive: false }
  ),
  page(
    'react-native',
    'add',
    { '.': ['add', 'subtract', 'multiply', 'divide', 'negate', 'Operand', 'Percent'] },
    { isLive: false }
  ),
  page('react-native', 'alpha', { '.': ['alpha'] }, { isLive: false }),
  page(
    'react-native',
    'px',
    { '.': ['px', 'rem', 'em', 'ms', 's', 'deg', 'turn'] },
    { isLive: false }
  ),
  page(
    'react-native',
    'animated',
    {
      './animated': ['animated', 'AnimatedDriver'],
      '.': ['AnimatedDriver', 'Motion', 'MotionContext', 'LayoutDriver', 'LayoutTransitionTiming'],
    },
    { isLive: false, also: { 'react-hybrid': { '.': ['AnimatedDriver'] } } }
  ),
]
