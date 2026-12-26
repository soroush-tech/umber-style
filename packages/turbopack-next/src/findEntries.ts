import { existsSync, readdirSync } from 'node:fs'
import path from 'node:path'
import type { AppEntry } from '@umber-style/compiler/turbopack'

/** The files of the App Router that Next.js loads by itself and that render, without their extension. */
const ENTRIES = new Set([
  'page',
  'layout',
  'template',
  'default',
  'error',
  'global-error',
  'loading',
  'not-found',
  'global-not-found',
  'forbidden',
  'unauthorized',
])

/** The entries that are around every page of their folder and of those in it. */
const PARENT = /^(?:layout|template)\./

/** What Next.js takes as `pageExtensions` when the config has none. */
const EXTENSIONS = ['tsx', 'ts', 'jsx', 'js']

/**
 * The entries of the App Router of the project in `root`, each with the layouts around it; none with no `app`
 * folder. `extensions` is `pageExtensions` of the config.
 */
export function findEntries(root: string, extensions: readonly string[] = EXTENSIONS): AppEntry[] {
  const isEntry = (name: string): boolean =>
    extensions.some(
      (extension) =>
        name.endsWith(`.${extension}`) && ENTRIES.has(name.slice(0, -extension.length - 1))
    )
  const app = [path.join(root, 'app'), path.join(root, 'src/app')].find((folder) =>
    existsSync(folder)
  )
  const readFolder = (folder: string, above: readonly string[]): AppEntry[] => {
    const items = readdirSync(folder, { withFileTypes: true })
    const files = items
      .filter((item) => item.isFile() && isEntry(item.name))
      .map(({ name }) => path.join(folder, name))
    const parents = [...above, ...files.filter((file) => PARENT.test(path.basename(file)))]
    return [
      ...files.map((file) => ({ file, parents })),
      ...items
        .filter((item) => item.isDirectory())
        .flatMap(({ name }) => readFolder(path.join(folder, name), parents)),
    ]
  }
  return app === undefined ? [] : readFolder(app, [])
}
