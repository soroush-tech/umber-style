import { page, type DocsPage } from './page'

export const styledPages: readonly DocsPage[] = [
  page('styled', 'styled', { '.': ['default', 'styled'] }, { isLive: false }),
]
