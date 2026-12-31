import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'

// Gives the server what `leaveOut` takes: what each CSS file of the browser build holds, and the CSS files
// that every page links, those of the entry. Nuxt builds the browser first, then the server.
export function leftOut(): Plugin {
  const id = 'virtual:left-out'
  let files: string[] = []
  let outDir = ''
  return {
    name: 'fixture:left-out',
    enforce: 'post',
    generateBundle(_options, bundle) {
      if (this.environment.config.consumer !== 'client') return
      outDir = this.environment.config.build.outDir
      files = Object.values(bundle).flatMap((chunk) =>
        chunk.type === 'chunk' && chunk.isEntry ? [...(chunk.viteMetadata?.importedCss ?? [])] : []
      )
    },
    resolveId: (source) => (source === id ? `\0${id}` : undefined),
    load(source) {
      if (source !== `\0${id}`) return undefined
      const styles = outDir ? readFileSync(join(outDir, '.vite', 'umber.json'), 'utf8') : '{}'
      return `export const styles = ${styles}\nexport const files = ${JSON.stringify(files)}`
    },
  }
}
