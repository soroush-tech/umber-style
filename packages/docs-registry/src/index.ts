// The registry of the reference pages: for each public API its package, entry, name, route and two
// files. The docs site is built from it (#8); index.test.ts checks it against the disk and the
// exports of each package. See index.md.

import { cachePages } from './pages/cache'
import { corePages } from './pages/core'
import { cssPages } from './pages/css'
import { isPropValidPages } from './pages/is-prop-valid'
import { motionPages } from './pages/motion'
import { nextPages } from './pages/next'
import { reactPages } from './pages/react'
import { reactNativePages } from './pages/react-native'
import { reactHybridPages } from './pages/react-hybrid'
import { rtlPages } from './pages/rtl'
import { serverPages } from './pages/server'
import { vuePages } from './pages/vue'
import { turbopackNextPages } from './pages/turbopack-next'
import { eslintPluginPages } from './pages/eslint-plugin'
import { styledPages } from './pages/styled'
import { viteReactPages } from './pages/vite-react'
import { viteVuePages } from './pages/vite-vue'
import type { DocsPage } from './pages/page'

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
  ...motionPages,
  ...cssPages,
  ...rtlPages,
  ...cachePages,
  ...serverPages,
  ...isPropValidPages,
  ...nextPages,
  ...corePages,
  ...reactPages,
  ...reactNativePages,
  ...reactHybridPages,
  ...vuePages,
  ...viteReactPages,
  ...viteVuePages,
  ...turbopackNextPages,
  ...eslintPluginPages,
  ...styledPages,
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
