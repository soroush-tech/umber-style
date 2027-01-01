import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'

/** The module that `runtime/leftOut.server` imports. */
const ID = 'virtual:umber-nuxt/left-out'

/**
 * The Vite plugin that gives the server what `leaveOut` takes: what each CSS file of the build for the browser
 * holds, and the CSS files that every page links, those of the entry. Nuxt builds the browser first, then the
 * server. In `nuxt dev`, where there is no build for the browser, both are empty.
 */
export function createLeftOut(): Plugin {
  let files: string[] = []
  let outDir = ''
  return {
    name: 'umber-style:left-out',
    enforce: 'post',
    generateBundle(_options, bundle) {
      if (this.environment.config.consumer !== 'client') return
      outDir = this.environment.config.build.outDir
      files = Object.values(bundle).flatMap((chunk) =>
        chunk.type === 'chunk' && chunk.isEntry ? [...(chunk.viteMetadata?.importedCss ?? [])] : []
      )
    },
    resolveId: (source) => (source === ID ? `\0${ID}` : undefined),
    load(source) {
      if (source !== `\0${ID}`) return undefined
      // `umber()` writes it in the build for the browser.
      const styles = outDir ? readFileSync(join(outDir, '.vite', 'umber.json'), 'utf8') : '{}'
      return `export const styles = ${styles}\nexport const files = ${JSON.stringify(files)}`
    },
  }
}
