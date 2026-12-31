import { page, type DocsPage } from './page'

export const serverPages: readonly DocsPage[] = [
  page(
    'server',
    'createInstance',
    {
      './create-instance': [
        'createInstance',
        'Cache',
        'StyleChunk',
        'CriticalOptions',
        'CriticalStyles',
        'CriticalChunks',
        'ServerInstance',
      ],
    },
    { entry: 'create-instance', isLive: false }
  ),
  page(
    'server',
    'cookie',
    { './cookie': ['themeCookie', 'readThemeChoices', 'CachePlugin', 'ThemeChoices'] },
    { isLive: false }
  ),
]
