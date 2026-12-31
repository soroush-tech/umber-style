import { page, type DocsPage } from './page'

export const rtlPages: readonly DocsPage[] = [
  page('rtl', 'rtl', { '.': ['rtl', 'RtlOptions', 'RtlPlugin', 'CachePlugin'] }),
  page('rtl', 'dir', { '.': ['dir', 'DirValues'] }),
  page('rtl', 'keep', { '.': ['keep'] }),
]
