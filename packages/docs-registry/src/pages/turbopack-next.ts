import { page, type DocsPage } from './page'

export const turbopackNextPages: readonly DocsPage[] = [
  page(
    'turbopack-next',
    'withUmber',
    { '.': ['withUmber', 'UmberOptions', 'ConfigFunction'] },
    { isLive: false }
  ),
  page(
    'turbopack-next',
    'runtime',
    { './runtime': ['compiled', 'registerLinked', 'withPlan'] },
    { isLive: false }
  ),
  page('turbopack-next', 'loader', { './loader': ['default'] }, { isLive: false }),
]
