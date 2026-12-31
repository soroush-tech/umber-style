import { page, type DocsPage } from './page'

export const cssPages: readonly DocsPage[] = [
  page('css', 'css', {
    '.': ['css', 'CssFunction', 'CssInput'],
    './create-instance': ['CssFunction', 'CssInput'],
  }),
  page('css', 'cx', { '.': ['cx', 'ClassNamesInput'], './create-instance': ['ClassNamesInput'] }),
  page('css', 'keyframes', {
    '.': ['keyframes', 'KeyframesFunction'],
    './create-instance': ['KeyframesFunction'],
  }),
  page('css', 'injectGlobal', {
    '.': ['injectGlobal', 'InjectGlobalFunction', 'InjectGlobalInput'],
    './create-instance': ['InjectGlobalFunction', 'InjectGlobalInput'],
  }),
  page('css', 'instance', {
    '.': ['cache', 'sheet', 'flush', 'hydrate', 'getRegisteredStyles', 'merge'],
  }),
  page(
    'css',
    'createInstance',
    {
      '.': ['CssInstance', 'InstanceOptions', 'SharedCache'],
      './create-instance': ['createInstance', 'CssInstance', 'InstanceOptions', 'SharedCache'],
    },
    { entry: 'create-instance' }
  ),
  page(
    'css',
    'types',
    {
      '.': [
        'Cache',
        'CacheOptions',
        'CSSObject',
        'GlobalStyleObject',
        'Interpolation',
        'Keyframes',
        'KeyframesSteps',
        'Register',
        'SerializedStyles',
        'Sheet',
        'StyleObject',
        'StyleTypeOptions',
        'Theme',
        'UmberCache',
        'UmberSheet',
        'WebStyleObject',
      ],
      './create-instance': [
        'Cache',
        'CacheOptions',
        'GlobalStyleObject',
        'KeyframesSteps',
        'Sheet',
        'StyleObject',
        'UmberCache',
        'UmberSheet',
        'WebStyleObject',
      ],
    },
    { isLive: false }
  ),
]
