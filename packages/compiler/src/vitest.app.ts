import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build, type InlineConfig, type Plugin, type Rolldown } from 'vite'
import type { CompiledStyles } from './runtime'
import { createUmber, type UmberOptions } from './vite'

const source = (file: string): string => fileURLToPath(new URL(file, import.meta.url))

/** The setup module of the test apps. */
export const SETUP = `import { configure } from '@umber-style/react'
import { compiled } from '@umber-style/vite-react/runtime'
configure({
  prefix: 'app',
  serverTheme: { palette: { primary: 'teal' }, space: [0, 4, 8] },
  plugins: [compiled()],
})
`

/** What a build of a test app gave. */
export interface BuiltApp {
  /** The text of each CSS file, by its name with no hash (`main.css`). */
  css: Record<string, string>
  /** The JavaScript of every chunk, joined. */
  js: string
  chunks: Rolldown.OutputChunk[]
  /** What `.vite/umber.json` holds, by the name of each CSS file with no hash. */
  styles: CompiledStyles
  /** What the plugin warned about. */
  warnings: string[]
}

/** Writes `files` into a folder of their own and returns it. */
export function writeApp(files: Record<string, string>): string {
  const root = realpathSync.native(mkdtempSync(path.join(tmpdir(), 'umber-vite-')))
  const page =
    '<!doctype html><html><head></head><body><script type="module" src="/main.ts"></script></body></html>'
  for (const [name, text] of Object.entries({
    'index.html': page,
    'setup.ts': SETUP,
    // Vite names the CSS file of a library after the nearest package with a name.
    'package.json': '{ "name": "app" }',
    ...files,
  })) {
    const file = path.join(root, name)
    mkdirSync(path.dirname(file), { recursive: true })
    writeFileSync(file, text)
  }
  return root
}

/** The name of a CSS file with no folder and no hash. */
const readName = (fileName: string): string =>
  path.basename(fileName).replace(/-[\w-]{8}\.css$/, '.css')

/** Builds the app in `root` with the plugin and its `options`, not minified, and with `more` over the config. */
export async function buildApp(
  root: string,
  more: InlineConfig = {},
  plugins: Plugin[] = [],
  options?: UmberOptions
): Promise<BuiltApp> {
  const warnings: string[] = []
  const { build: moreBuild, ...rest } = more
  const result = await build({
    root,
    configFile: false,
    logLevel: 'silent',
    plugins: [createUmber('react', options), ...plugins],
    resolve: {
      alias: {
        '@umber-style/react': source('../../react/src/index.ts'),
        '@umber-style/vite-react/runtime': source('./runtime.ts'),
      },
    },
    ...rest,
    build: {
      write: false,
      minify: false,
      cssMinify: false,
      ...moreBuild,
      rolldownOptions: {
        onLog: (_level, log) => {
          if (log.plugin?.startsWith('umber-style:')) warnings.push(log.message)
        },
        ...moreBuild?.rolldownOptions,
      },
    },
  })
  const { output } = (Array.isArray(result) ? result[0] : result) as Rolldown.RolldownOutput
  const chunks = output.filter((file) => file.type === 'chunk')
  const css: Record<string, string> = {}
  let styles: CompiledStyles = {}
  for (const file of output) {
    if (file.type !== 'asset') continue
    if (file.fileName.endsWith('.css')) css[readName(file.fileName)] = String(file.source)
    if (file.fileName === '.vite/umber.json') {
      const held = Object.entries(JSON.parse(String(file.source)) as CompiledStyles)
      styles = Object.fromEntries(held.map(([name, module]) => [readName(name), module]))
    }
  }
  return { css, js: chunks.map(({ code }) => code).join('\n'), chunks, styles, warnings }
}

/** Removes the folder of an app. */
export function removeApp(root: string): void {
  rmSync(root, { recursive: true, force: true })
}

/** The fenced blocks of a page of `docs/`, or of a part of one: the language, the file named on the first line, the text. */
export function readBlocks(page: string): { language: string; name?: string; text: string }[] {
  const fences = /^```(\w+)\n(?:(?:\/\/|<!--) (\S+)(?: -->)?\n)?([^]*?)^```$/gm
  return [...page.matchAll(fences)].map(([, language, name, text]) => ({ language, name, text }))
}

/** CSS with no white space and no last semicolon of a rule: a page shows it as the formatter leaves it. */
export function compactCss(css: string): string {
  return css.replaceAll(/\s+|;(?=\s*})/g, '')
}
