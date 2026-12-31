import { page, type DocsPage } from './page'

export const corePages: readonly DocsPage[] = [
  page(
    'core',
    'createEngine',
    {
      '.': [
        'createEngine',
        'createLazyEngine',
        'NO_THEME_MESSAGE',
        'Engine',
        'EngineOptions',
        'ColorScheme',
        'Styler',
        'StylerOptions',
        'StyleInput',
        'StyleFunction',
        'StyleResult',
      ],
    },
    {
      also: {
        react: { '.': ['ColorScheme', 'Engine', 'StyleInput', 'StylerOptions'] },
        vue: { '.': ['Engine', 'ColorScheme', 'StylerOptions', 'StyleInput'] },
        'react-native': { '.': ['ColorScheme', 'StylerOptions'] },
        'react-hybrid': { '.': ['ColorScheme'] },
      },
    }
  ),
  page(
    'core',
    'SheetEntry',
    {
      '.': [
        'SheetEntry',
        'SheetEntries',
        'SheetInput',
        'SheetStyles',
        'ObjectSheet',
        'ThemedSheet',
        'ThemedEntry',
        'ThemedEntries',
        'isSheetEntry',
        'isThemedSheet',
        'findEntryCache',
      ],
    },
    {
      also: {
        react: {
          '.': ['ObjectSheet', 'SheetStyles', 'SheetEntry', 'ThemedEntries', 'ThemedEntry'],
        },
        vue: { '.': ['SheetEntry', 'SheetStyles', 'ObjectSheet', 'ThemedEntry', 'ThemedEntries'] },
        'react-native': { '.': ['ThemedEntry', 'ThemedEntries'] },
        'react-hybrid': { '.': ['SheetEntry', 'ThemedEntry', 'ThemedEntries'] },
      },
    }
  ),
  page(
    'core',
    'BindingOptions',
    { '.': ['BindingOptions', 'PropsTaking', 'WrapperOwnStatics', 'ThemeText'] },
    {
      isLive: false,
      also: {
        react: { '.': ['BindingOptions', 'PropsTaking', 'WrapperOwnStatics'] },
        vue: { '.': ['BindingOptions'] },
        'react-native': { '.': ['BindingOptions', 'PropsTaking', 'WrapperOwnStatics'] },
        'react-hybrid': { '.': ['PropsTaking'] },
      },
    }
  ),
  page(
    'core',
    'createCache',
    {
      '.': [
        'createCache',
        'Cache',
        'CacheOptions',
        'ClassValue',
        'ClassLayer',
        'ClassOptions',
        'HeldClass',
        'StyleOptions',
        'RootInsertOptions',
        'GlobalInsertOptions',
        'GlobalRules',
        'RuleLayer',
        'RULE_LAYERS',
        'UmberCache',
        'UmberSheet',
        'SerializedRule',
      ],
    },
    {
      also: {
        react: { '.': ['Cache'] },
        vue: { '.': ['Cache'] },
        'react-native': { '.': ['Cache'] },
      },
    }
  ),
  page('core', 'createDomSheet', {
    '.': ['createDomSheet', 'createMemorySheet', 'DomSheetOptions', 'Sheet'],
  }),
  page('core', 'extractPageStyles', {
    '.': [
      'extractPageStyles',
      'extractPageStyleParts',
      'createStyleTag',
      'PageStyleOptions',
      'PageStyles',
      'StyleTagOptions',
      'PageExtractOptions',
      'PagePart',
      'PageParts',
    ],
  }),
  page(
    'core',
    'setNonceSource',
    { '.': ['setNonceSource', 'NonceSource'] },
    {
      isLive: false,
      also: {
        react: { '.': ['setNonceSource', 'NonceSource'] },
        vue: { '.': ['setNonceSource', 'NonceSource'] },
        'react-native': { '.': ['setNonceSource', 'NonceSource'] },
        'react-hybrid': { '.': ['NonceSource'] },
      },
    }
  ),
  page(
    'core',
    'mergeStyles',
    {
      '.': [
        'mergeStyles',
        'readLabel',
        'compileRules',
        'StyleObject',
        'StyleValue',
        'DEFAULT_SCOPING',
        'Scoping',
        'ThemeSetScope',
      ],
    },
    {
      also: {
        react: { '.': ['StyleObject'] },
        vue: { '.': ['StyleObject'] },
        'react-hybrid': { '.': ['StyleObject'] },
      },
    }
  ),
  page('core', 'markValue', { '.': ['markValue', 'MarkedValue', 'ValueComposition'] }),
  page(
    'core',
    'CachePlugin',
    {
      '.': [
        'CachePlugin',
        'PluginDeclaration',
        'PluginResult',
        'PluginSheetOptions',
        'PluginBase',
        'PluginBaseRequest',
        'PluginServerRule',
      ],
    },
    {
      isLive: false,
      also: {
        'vite-react': { './runtime': ['CachePlugin'] },
        'vite-vue': { './runtime': ['CachePlugin'] },
        'turbopack-next': { './runtime': ['CachePlugin'] },
        react: { '.': ['CachePlugin'] },
        vue: { '.': ['CachePlugin'] },
        'react-hybrid': { '.': ['CachePlugin'] },
      },
    }
  ),
  page(
    'core',
    'px',
    { '.': ['px', 'rem', 'em', 'ms', 's', 'deg', 'turn'] },
    {
      also: {
        react: { '.': ['ms', 'px', 'rem', 's', 'deg', 'turn', 'em'] },
        vue: { '.': ['px', 'rem', 'em', 'ms', 's', 'deg', 'turn'] },
      },
    }
  ),
  page(
    'core',
    'add',
    { '.': ['add', 'subtract', 'multiply', 'divide', 'negate', 'Operand'] },
    {
      also: {
        react: { '.': ['add', 'divide', 'multiply', 'negate', 'subtract'] },
        vue: { '.': ['add', 'subtract', 'multiply', 'divide', 'negate'] },
      },
    }
  ),
  page(
    'core',
    'alpha',
    { '.': ['alpha', 'isAlphaColor', 'AlphaColor'] },
    {
      also: {
        react: { '.': ['alpha', 'AlphaColor'] },
        vue: { '.': ['alpha', 'AlphaColor'] },
        'react-hybrid': { '.': ['AlphaColor'] },
      },
    }
  ),
  page(
    'core',
    'keyframes',
    {
      '.': [
        'keyframes',
        'Keyframes',
        'KeyframesStep',
        'KeyframesSteps',
        'KeyframesBlock',
        'KeyframesBlocks',
        'KeyframesComposition',
        'KeyframesContent',
        'KeyframesInput',
        'KeyframesOptions',
      ],
    },
    {
      also: {
        react: {
          '.': [
            'keyframes',
            'KeyframesInput',
            'KeyframesOptions',
            'Keyframes',
            'KeyframesBlock',
            'KeyframesBlocks',
            'KeyframesComposition',
            'KeyframesContent',
            'KeyframesSteps',
          ],
        },
        vue: {
          '.': [
            'Keyframes',
            'KeyframesSteps',
            'KeyframesBlock',
            'KeyframesBlocks',
            'KeyframesComposition',
            'KeyframesContent',
            'KeyframesInput',
            'KeyframesOptions',
          ],
        },
        'react-native': { '.': ['KeyframesInput', 'KeyframesOptions'] },
        'react-hybrid': {
          '.': [
            'KeyframesInput',
            'KeyframesOptions',
            'KeyframesBlock',
            'KeyframesBlocks',
            'KeyframesComposition',
            'KeyframesContent',
            'KeyframesSteps',
          ],
        },
      },
    }
  ),
  page(
    'core',
    'globalStyles',
    {
      '.': [
        'globalStyles',
        'GlobalStyles',
        'GlobalStylesInput',
        'GlobalInput',
        'GlobalStyleObject',
        'GlobalStyleValue',
        'AtRuleDescriptors',
      ],
    },
    {
      also: {
        react: {
          '.': [
            'globalStyles',
            'GlobalStylesInput',
            'GlobalInput',
            'GlobalStyleObject',
            'GlobalStyles',
          ],
        },
        vue: { '.': ['GlobalStyles', 'GlobalStylesInput', 'GlobalInput', 'GlobalStyleObject'] },
        'react-native': { '.': ['GlobalStyles', 'GlobalStylesInput', 'GlobalInput'] },
        'react-hybrid': {
          '.': ['GlobalInput', 'GlobalStyleObject', 'GlobalStyles', 'GlobalStylesInput'],
        },
      },
    }
  ),
  page(
    'core',
    'WebStyleObject',
    {
      '.': [
        'WebStyleObject',
        'CSSObject',
        'WebProperties',
        'WebNested',
        'StyleTypeOptions',
        'Interpolation',
        'InterpolationResult',
        'CssArgument',
        'ComponentSelector',
        'TemplateValue',
        'StaticTemplateValue',
        'SerializedStyles',
      ],
    },
    {
      isLive: false,
      also: {
        styled: { '.': ['CSSObject', 'StyleTypeOptions'] },
        react: {
          '.': [
            'ComponentSelector',
            'CSSObject',
            'CssArgument',
            'InterpolationResult',
            'SerializedStyles',
            'StaticTemplateValue',
            'TemplateValue',
            'StyleTypeOptions',
            'WebNested',
            'WebProperties',
            'WebStyleObject',
          ],
        },
        vue: {
          '.': [
            'WebStyleObject',
            'CSSObject',
            'WebProperties',
            'WebNested',
            'StyleTypeOptions',
            'InterpolationResult',
            'CssArgument',
            'ComponentSelector',
            'TemplateValue',
            'StaticTemplateValue',
            'SerializedStyles',
          ],
        },
        'react-native': { '.': ['StaticTemplateValue'] },
        'react-hybrid': {
          '.': [
            'StaticTemplateValue',
            'StyleTypeOptions',
            'WebNested',
            'WebProperties',
            'WebStyleObject',
          ],
        },
      },
    }
  ),
  page(
    'core',
    'state',
    {
      '.': [
        'state',
        'readState',
        'STATE_SELECTORS',
        'StateKey',
        'StateName',
        'at',
        'NestedKey',
        'ThemeKey',
        'SchemeKey',
        'SchemeName',
      ],
    },
    {
      also: {
        react: {
          '.': [
            'at',
            'state',
            'NestedKey',
            'SchemeKey',
            'SchemeName',
            'StateKey',
            'StateName',
            'ThemeKey',
          ],
        },
        vue: {
          '.': [
            'state',
            'StateKey',
            'StateName',
            'at',
            'NestedKey',
            'ThemeKey',
            'SchemeKey',
            'SchemeName',
          ],
        },
        'react-native': {
          '.': [
            'state',
            'StateKey',
            'StateName',
            'NestedKey',
            'ThemeKey',
            'SchemeKey',
            'SchemeName',
          ],
        },
        'react-hybrid': {
          '.': ['NestedKey', 'SchemeName', 'StateName', 'ThemeKey', 'SchemeKey', 'StateKey'],
        },
      },
    }
  ),
  page(
    'core',
    'SharedStyleObject',
    {
      '.': [
        'SharedStyleObject',
        'SharedProperties',
        'SharedStyleValue',
        'SharedStyleResult',
        'SharedStyleFunction',
        'SharedStyleInput',
        'SharedAnyStyleInput',
        'SharedStateStyle',
        'SharedSheetStyles',
        'SharedSheetInput',
        'SharedObjectSheet',
        'SharedTheme',
        'SharedLength',
        'SharedLengthStep',
        'SharedUnitValue',
        'SharedKey',
        'SharedLengthKey',
        'SharedAutoLengthKey',
        'SharedLengthThemeKey',
        'SharedStateKey',
        'SharedSchemeKey',
        'SharedPercent',
        'SharedLengthNumber',
        'SharedPx',
        'SharedRem',
        'SharedEm',
        'SharedMs',
        'SharedS',
        'SharedDeg',
        'SharedTurn',
        'NativeStyleTypes',
      ],
    },
    {
      isLive: false,
      also: {
        'react-native': {
          '.': [
            'SharedTheme',
            'SharedLength',
            'SharedLengthStep',
            'SharedUnitValue',
            'SharedLengthThemeKey',
            'SharedEm',
          ],
        },
        'react-hybrid': {
          '.': [
            'SharedDeg',
            'SharedEm',
            'SharedKey',
            'SharedLengthThemeKey',
            'SharedMs',
            'SharedObjectSheet',
            'SharedPercent',
            'SharedProperties',
            'SharedPx',
            'SharedRem',
            'SharedS',
            'SharedSchemeKey',
            'SharedSheetInput',
            'SharedSheetStyles',
            'SharedStateKey',
            'SharedStateStyle',
            'SharedStyleFunction',
            'SharedAnyStyleInput',
            'SharedStyleInput',
            'SharedStyleObject',
            'SharedStyleResult',
            'SharedStyleValue',
            'SharedTurn',
            'SharedTheme',
          ],
        },
      },
    }
  ),
  page(
    'core',
    'Theme',
    { '.': ['Theme', 'Register', 'DeepPartial', 'DeepPartialObject', 'ThemeInput'] },
    {
      isLive: false,
      also: {
        styled: { '.': ['Register'] },
        react: { '.': ['DeepPartial', 'DeepPartialObject', 'Register', 'ThemeInput'] },
        vue: { '.': ['Register', 'DeepPartialObject', 'ThemeInput'] },
        'react-native': { '.': ['Register', 'DeepPartial', 'DeepPartialObject', 'ThemeInput'] },
        'react-hybrid': { '.': ['Register', 'DeepPartial'] },
      },
    }
  ),
  page(
    'core',
    'defineTheme',
    {
      '.': [
        'defineTheme',
        'variable',
        'fallback',
        'val',
        'asIs',
        'DefinedTheme',
        'ThemeModes',
        'ThemePath',
        'TokenMode',
      ],
    },
    {
      also: {
        react: {
          '.': [
            'asIs',
            'defineTheme',
            'fallback',
            'val',
            'variable',
            'DefinedTheme',
            'ThemeModes',
            'ThemePath',
          ],
        },
        vue: {
          '.': [
            'defineTheme',
            'variable',
            'fallback',
            'val',
            'asIs',
            'DefinedTheme',
            'ThemeModes',
            'ThemePath',
          ],
        },
        'react-native': {
          '.': [
            'defineTheme',
            'variable',
            'fallback',
            'val',
            'asIs',
            'DefinedTheme',
            'ThemeModes',
            'ThemePath',
          ],
        },
        'react-hybrid': { '.': ['DefinedTheme', 'ThemeModes', 'ThemePath'] },
      },
    }
  ),
  page(
    'core',
    'createTokens',
    {
      '.': [
        'createTokens',
        'Tokens',
        'TokenOptions',
        'ThemeRefs',
        'findMissingPaths',
        'mergeDeep',
        'KeywordReport',
        'MarkReport',
        'RegisteredSyntax',
      ],
    },
    { also: { react: { '.': ['ThemeRefs'] }, vue: { '.': ['ThemeRefs'] } } }
  ),
  page(
    'core',
    'themeScript',
    {
      '.': [
        'themeScript',
        'themeAttributes',
        'ThemeScriptOptions',
        'ThemeChoices',
        'SystemOption',
        'SystemNames',
      ],
    },
    {
      also: {
        react: { '.': ['themeAttributes', 'themeScript', 'ThemeChoices', 'ThemeScriptOptions'] },
        vue: {
          '.': [
            'themeScript',
            'themeAttributes',
            'ThemeScriptOptions',
            'ThemeChoices',
            'SystemOption',
            'SystemNames',
          ],
        },
      },
    }
  ),
  page(
    'core',
    'isLiveValue',
    { '.': ['isLiveValue', 'LiveValue', 'LivePercent', 'AnyLiveValue'] },
    {
      isLive: false,
      also: {
        react: { '.': ['LivePercent', 'LiveValue'] },
        vue: { '.': ['LiveValue', 'LivePercent'] },
      },
    }
  ),
  page('core', 'findMissingStyles', {
    '.': [
      'findMissingStyles',
      'FindMissingStylesOptions',
      'StyleProblem',
      'StyleProblemKind',
      'isDevelopment',
    ],
  }),
  page(
    'core',
    'testing',
    { './testing': ['resetForTests'] },
    {
      isLive: false,
      also: {
        react: { './testing': ['resetForTests'] },
        vue: { './testing': ['resetForTests'] },
        'react-native': { './testing': ['resetForTests'] },
        'react-hybrid': { './testing': ['resetForTests'] },
      },
    }
  ),
]
