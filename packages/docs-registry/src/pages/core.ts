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
    { also: { react: { '.': ['ColorScheme', 'Engine', 'StyleInput', 'StylerOptions'] } } }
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
      },
    }
  ),
  page(
    'core',
    'BindingOptions',
    { '.': ['BindingOptions', 'PropsTaking', 'WrapperOwnStatics', 'ThemeText'] },
    {
      isLive: false,
      also: { react: { '.': ['BindingOptions', 'PropsTaking', 'WrapperOwnStatics'] } },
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
    { also: { react: { '.': ['Cache'] } } }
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
    { isLive: false, also: { react: { '.': ['setNonceSource', 'NonceSource'] } } }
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
    { also: { react: { '.': ['StyleObject'] } } }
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
    { isLive: false, also: { react: { '.': ['CachePlugin'] } } }
  ),
  page(
    'core',
    'px',
    { '.': ['px', 'rem', 'em', 'ms', 's', 'deg', 'turn'] },
    { also: { react: { '.': ['ms', 'px', 'rem', 's', 'deg', 'turn', 'em'] } } }
  ),
  page(
    'core',
    'add',
    { '.': ['add', 'subtract', 'multiply', 'divide', 'negate', 'Operand'] },
    { also: { react: { '.': ['add', 'divide', 'multiply', 'negate', 'subtract'] } } }
  ),
  page(
    'core',
    'alpha',
    { '.': ['alpha', 'isAlphaColor', 'AlphaColor'] },
    { also: { react: { '.': ['alpha', 'AlphaColor'] } } }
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
    { isLive: false }
  ),
  page(
    'core',
    'Theme',
    { '.': ['Theme', 'Register', 'DeepPartial', 'DeepPartialObject', 'ThemeInput'] },
    {
      isLive: false,
      also: { react: { '.': ['DeepPartial', 'DeepPartialObject', 'Register', 'ThemeInput'] } },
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
    { also: { react: { '.': ['ThemeRefs'] } } }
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
      },
    }
  ),
  page(
    'core',
    'isLiveValue',
    { '.': ['isLiveValue', 'LiveValue', 'LivePercent', 'AnyLiveValue'] },
    { isLive: false, also: { react: { '.': ['LivePercent', 'LiveValue'] } } }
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
    { isLive: false, also: { react: { './testing': ['resetForTests'] } } }
  ),
]
