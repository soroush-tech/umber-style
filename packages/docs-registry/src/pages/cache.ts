import { page, type DocsPage } from './page'

export const cachePages: readonly DocsPage[] = [
  page(
    'cache',
    'createCache',
    {
      '.': [
        'createCache',
        'UmberCacheOptions',
        'CacheOptions',
        'SerializedRule',
        'UmberCache',
        'UmberSheet',
      ],
    },
    {
      also: {
        react: { '.': ['createCache', 'UmberCache', 'UmberCacheOptions'] },
        vue: { '.': ['createCache', 'UmberCacheOptions', 'UmberCache'] },
        'react-native': { '.': ['createCache', 'UmberCacheOptions', 'UmberCache'] },
        'react-hybrid': { '.': ['UmberCache', 'UmberCacheOptions'] },
      },
    }
  ),
]
