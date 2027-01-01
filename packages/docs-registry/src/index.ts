// The registry of the reference pages: for each public API its package, entry, name, route and two
// files. The docs site is built from it (#8); index.test.ts checks it against the disk and the
// exports of each package. See index.md.

import cache from './pages/cache.json'
import core from './pages/core.json'
import css from './pages/css.json'
import isPropValid from './pages/is-prop-valid.json'
import motion from './pages/motion.json'
import next from './pages/next.json'
import nuxt from './pages/nuxt.json'
import react from './pages/react.json'
import reactNative from './pages/react-native.json'
import reactHybrid from './pages/react-hybrid.json'
import rtl from './pages/rtl.json'
import server from './pages/server.json'
import vue from './pages/vue.json'
import turbopackNext from './pages/turbopack-next.json'
import eslintPlugin from './pages/eslint-plugin.json'
import styled from './pages/styled.json'
import viteReact from './pages/vite-react.json'
import viteVue from './pages/vite-vue.json'
import { pagesOf, type DocsPage } from './pages/page'

export type { DocsPage } from './pages/page'
export { reexports, type DocsReexport } from './reexports'

export interface DocsApi {
  package: string
  entry: string
  name: string
  route: string
  docs: string
  demo: string
}

export const pages: readonly DocsPage[] = [
  ...pagesOf('motion', motion),
  ...pagesOf('css', css),
  ...pagesOf('rtl', rtl),
  ...pagesOf('cache', cache),
  ...pagesOf('server', server),
  ...pagesOf('is-prop-valid', isPropValid),
  ...pagesOf('next', next),
  ...pagesOf('core', core),
  ...pagesOf('react', react),
  ...pagesOf('react-native', reactNative),
  ...pagesOf('react-hybrid', reactHybrid),
  ...pagesOf('vue', vue),
  ...pagesOf('nuxt', nuxt),
  ...pagesOf('vite-react', viteReact),
  ...pagesOf('vite-vue', viteVue),
  ...pagesOf('turbopack-next', turbopackNext),
  ...pagesOf('eslint-plugin', eslintPlugin),
  ...pagesOf('styled', styled),
]

/** Each public API, with the page that documents it. */
export const apis: readonly DocsApi[] = pages.flatMap((docsPage) => {
  const own = [docsPage.package, docsPage.exports] as const
  const others = Object.entries(docsPage.also).map(
    ([folder, exports]) => [`@umber-style/${folder}`, exports] as const
  )
  return [own, ...others].flatMap(([name, exports]) =>
    Object.entries(exports).flatMap(([entry, names]) =>
      names.map((api) => ({
        package: name,
        entry,
        name: api,
        route: docsPage.route,
        docs: docsPage.docs,
        demo: docsPage.demo,
      }))
    )
  )
})
