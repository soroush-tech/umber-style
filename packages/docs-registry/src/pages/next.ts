import { page, type DocsPage } from './page'

export const nextPages: readonly DocsPage[] = [
  page(
    'next',
    'StyleRegistry',
    { '.': ['StyleRegistry', 'StyleRegistryProps', 'UmberCache'] },
    { isLive: false }
  ),
  page(
    'next',
    'cookie',
    { './cookie': ['themeCookie', 'readThemeChoices', 'CachePlugin', 'ThemeChoices'] },
    { isLive: false }
  ),
]
