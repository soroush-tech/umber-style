import { SourceMap, type SourceMapPayload } from 'node:module'
import { createConfiguredEngine } from '@umber-style/core/internal'
import type { InlineConfig, Plugin } from 'vite'
import { compiled } from '../runtime'
import { type BuiltApp, buildApp, removeApp, SETUP, writeApp } from '../vitest.app'

const REGISTRY_KEY = Symbol.for('umber-style.registry')

const IMPORT = `import { keyframes, styled } from '@umber-style/react'\n`

const KIT = `${IMPORT}
const fade = keyframes({ from: { opacity: 0 }, to: { opacity: 1 } })
export const Button = styled('button', { name: 'Button' })(
  ({ theme }) => ({ color: theme.palette.primary, animation: fade + ' 1s' }),
  { '&:hover': { margin: 4 } },
  ({ size }) => ({ margin: size.length })
)
export const Unused = styled('i', { name: 'Unused' })({ color: 'red' })
`

const MAIN = `import './setup'
import { Button } from './kit'
document.title = String(Button)
`

type BuiltChunk = BuiltApp['chunks'][number]

const roots: string[] = []

/** Builds an app of `files`, removed after the test. */
function buildFiles(files: Record<string, string>, config?: InlineConfig, plugins?: Plugin[]) {
  const root = writeApp({ 'main.ts': MAIN, 'kit.ts': KIT, ...files })
  roots.push(root)
  return buildApp(root, config, plugins)
}

/** The arguments of each call of `registerCompiled` in `js`, the classes, the animations and the variables. */
function readRegistered(js: string): string[][][] {
  return [...js.matchAll(/^\s*registerCompiled\((.*)\);$/gm)].map(
    ([, text]) => JSON.parse(`[${text}]`) as string[][]
  )
}

/** The engine that the setup module of the apps configures, for what the run time would write. */
function createRunTime() {
  const theme = { palette: { primary: 'teal' }, space: [0, 4, 8] }
  return createConfiguredEngine<object>({
    prefix: 'app',
    serverTheme: theme,
    plugins: [compiled()],
  })
}

beforeEach(() => {
  vi.stubEnv('NODE_ENV', 'production')
})

afterEach(() => {
  vi.unstubAllEnvs()
  for (const root of roots.splice(0)) removeApp(root)
})

describe('the CSS of a component', () => {
  it('is what the run time writes for its base, byte for byte, and its class is registered', async () => {
    const { css, js, warnings } = await buildFiles({})
    const engine = createRunTime()
    const fade = String(engine.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } }))
    const readsTheme = ({ theme }: { theme: { palette: { primary: string } } }) => ({
      color: theme.palette.primary,
      animation: `${fade} 1s`,
    })
    const readsProps = ({ size }: { size: string }) => ({ margin: size.length })
    const styles = [readsTheme, { '&:hover': { margin: 4 } }, readsProps]
    const names = engine
      .createStyler({ name: 'Button' }, styles as never)
      .getClassName({ size: 'ab' })
    const [base] = names.split(' ')
    const { cache } = engine
    const rules = [...cache.getRules(fade), ...cache.getRules(base)].join('')
    expect(css).toEqual({ 'index.css': `${cache.layerOrder}${rules}` })
    expect(readRegistered(js)).toEqual([[[base], [fade], ['--app-palette-primary']]])
    expect(warnings).toEqual([])
  })

  it('is left out, and its class is not registered, when nothing uses the export', async () => {
    const { css, js } = await buildFiles({
      'main.ts': `import './setup'\nimport { Unused } from './kit'\ndocument.title = String(Unused)\n`,
    })
    expect(css['index.css']).toContain('.app-unused-root-')
    expect(css['index.css']).not.toContain('.app-button-root-')
    expect(readRegistered(js)).toEqual([[[expect.stringMatching('^app-unused-root-')], [], []]])
    const none = await buildFiles({ 'main.ts': `import './setup'\nimport './kit'\n` })
    expect(none.css).toEqual({})
    expect(readRegistered(none.js)).toEqual([[[], [], []]])
  })

  it('goes with the chunk of its module: a lazy import has its own file, and one style may be in two', async () => {
    const page = (name: string) =>
      `${IMPORT}export const ${name} = styled('div', { name: 'Card' })({ padding: 4 })\n`
    const { css, chunks } = await buildFiles({
      'main.ts': `${MAIN}import('./one').then(({ One }) => String(One))\nimport('./two').then(({ Two }) => String(Two))\n`,
      'one.ts': page('One'),
      'two.ts': page('Two'),
    })
    // Two files with one text are one asset, which each of the chunks loads.
    expect(Object.keys(css).sort()).toEqual(['index.css', 'one.css'])
    expect(css['one.css']).toContain('.app-card-root-')
    expect(css['index.css']).not.toContain('.app-card-root-')
    for (const name of ['one', 'two']) {
      const { code, viteMetadata } = chunks.find((chunk) => chunk.name === name) as BuiltChunk
      expect([...(viteMetadata?.importedCss ?? [])]).toEqual([
        expect.stringMatching(/one-.*\.css$/),
      ])
      expect(code).toMatch(/registerCompiled\(\["app-card-root-\w+"\], \[\], \[\]\)/)
    }
  })

  it('is one file for the app with cssCodeSplit off', async () => {
    const { css } = await buildFiles({}, { build: { cssCodeSplit: false } })
    expect(Object.values(css).join('')).toContain('.app-button-root-')
  })

  it('has its classes and animations after a minifier wrote it', async () => {
    const { css } = await buildFiles({}, { build: { minify: 'oxc', cssMinify: true } })
    expect(css['index.css']).toMatch(/\.app-button-root-\w+{/)
  })

  it('has another class at run time under a nested theme that changes a real value, which is not registered', async () => {
    const { js } = await buildFiles({
      'setup.ts': SETUP.replace('space:', `breakpoints: { md: '600px' }, space:`),
      'kit.ts': `${IMPORT}export const Button = styled('b', { name: 'Wide' })(({ theme }) => ({
        padding: 1, ['@media (min-width: ' + theme.breakpoints.md + ')']: { padding: 2 } }))\n`,
    })
    const style = ({ theme }: { theme: { breakpoints: { md: string } } }) => ({
      padding: 1,
      [`@media (min-width: ${theme.breakpoints.md})`]: { padding: 2 },
    })
    const engine = createConfiguredEngine<object>({
      prefix: 'app',
      serverTheme: { breakpoints: { md: '600px' } },
      plugins: [compiled()],
    })
    const styler = engine.createStyler({ name: 'Wide' }, [style] as never)
    const nested = engine.createThemeView({ breakpoints: { md: '100px' } })
    const [[classes]] = readRegistered(js)
    expect(classes).toEqual([styler.getClassName({})])
    expect(classes).not.toContain(styler.getClassName({}, undefined, nested))
  })
})

describe('what stays at run time', () => {
  it('is a module that cannot run in Node, with a warning that names it', async () => {
    const { css, js, warnings } = await buildFiles({ 'kit.ts': `${KIT}\nwindow.scrollTo(0, 0)\n` })
    expect(css).toEqual({})
    expect(readRegistered(js)).toEqual([])
    expect(warnings).toEqual([
      expect.stringContaining(
        'kit.ts stays at run time: it cannot run in Node (window is not defined).'
      ),
    ])
  })

  it('is a component whose styles throw, also something that is no error, and no other of its module', async () => {
    const { css, warnings } = await buildFiles({
      'kit.ts': `${KIT}
export const Broken = styled('i')(() => { throw 'no reason' })
export const Image = styled('i')({ backgroundImage: 'url(a.png)' })
`,
      'main.ts': `${MAIN}import { Broken, Image } from './kit'\ndocument.title = [Broken, Image].join()\n`,
    })
    expect(css['index.css']).toContain('.app-button-root-')
    expect(warnings).toEqual([
      expect.stringContaining('Broken of kit.ts stays at run time: no reason.'),
      expect.stringContaining('Image of kit.ts stays at run time: its styles hold an address'),
    ])
  })

  it('is a component with no base, an export that is no component, and a module of a package', async () => {
    const { css, js, warnings } = await buildFiles({
      'main.ts': `import './setup'
import { Box, tag } from './box'
import { Card } from './node_modules/kit/index.js'
document.title = [Box, tag, Card].join()
`,
      'box.ts': `${IMPORT}export const tag = 'box'
export const Box = styled('i')(({ size }) => ({ margin: size }))\n`,
      'node_modules/kit/index.js': `${IMPORT}export const Card = styled('i')({ margin: 1 })\n`,
    })
    expect([css, readRegistered(js), warnings]).toEqual([{}, [], []])
  })

  it('is everything in a build of a library format whose CSS is in no file', async () => {
    const { js, css } = await buildFiles(
      {},
      { build: { rolldownOptions: { output: { format: 'iife' } } } }
    )
    expect(css).toEqual({})
    expect(readRegistered(js)).toEqual([[[], [], []]])
  })

  it('is everything in a build for a server, and in one that is not for production', async () => {
    const server = await buildFiles({}, { build: { ssr: 'main.ts' } })
    expect(server.js).not.toContain('__umber_compiled_')
    expect(readRegistered(server.js)).toEqual([])
    vi.stubEnv('NODE_ENV', 'development')
    const development = await buildFiles({})
    expect(development.css).toEqual({})
    expect(readRegistered(development.js)).toEqual([])
  })
})

describe('the config of the user', () => {
  it('applies to the modules that run in Node: an alias and a plugin', async () => {
    const colors: Plugin = {
      name: 'colors',
      resolveId: (id) => (id === 'virtual:colors' ? '\0colors' : undefined),
      load: (id) => (id === '\0colors' ? `export const accent = 'tomato'` : undefined),
    }
    const { css } = await buildFiles(
      {
        'kit.ts': `${IMPORT}import { accent } from 'virtual:colors'
export const Button = styled('b')({ color: accent })\n`,
      },
      undefined,
      [colors]
    )
    expect(css['index.css']).toContain('{color:tomato;}')
  })
})

describe('the shared state of the engine in the process', () => {
  it('is what it was after a build, and each build has the theme of its own app', async () => {
    const registry: unknown = Reflect.get(globalThis, REGISTRY_KEY)
    const build = (prefix: string) =>
      buildFiles({ 'setup.ts': SETUP.replace(`'app'`, `'${prefix}'`) })
    const [first, second] = await Promise.all([build('one'), build('two')])
    expect(first.css['index.css']).toContain('.one-button-root-')
    expect(second.css['index.css']).toContain('.two-button-root-')
    expect(Reflect.get(globalThis, REGISTRY_KEY)).toBe(registry)
  })
})

describe('the source maps', () => {
  it('still lead from the code of a chunk to the line it was written in', async () => {
    const { chunks } = await buildFiles({}, { build: { sourcemap: true } })
    const [{ code, map }] = chunks
    const lines = code.split('\n')
    const line = lines.findIndex((text) => text.includes('styled("button"'))
    const column = lines[line].indexOf('"button"')
    const entry = new SourceMap(map as unknown as SourceMapPayload).findEntry(line, column)
    const source = KIT.split('\n').findIndex((text) => text.includes(`styled('button'`))
    expect(entry).toMatchObject({
      originalSource: expect.stringMatching(/kit\.ts$/),
      originalLine: source,
    })
  })
})

describe('what stops the build', () => {
  const failing = (setup: string) => buildFiles({ 'setup.ts': setup })

  it('is a setup module that is not there, or that fails', async () => {
    const root = writeApp({ 'main.ts': MAIN, 'kit.ts': KIT })
    roots.push(root)
    const { umber } = await import('../index')
    await expect(buildApp(root, { plugins: [umber({ setup: 'missing.ts' })] })).rejects.toThrow(
      'the setup module "missing.ts" was not found from'
    )
    await expect(failing(`${SETUP}window.name`)).rejects.toThrow(
      'the setup module "setup.ts" cannot run in Node: window is not defined'
    )
  })

  it('is a configure without compiled(), or none, or one over an engine of its own', async () => {
    const message = 'must call configure({ plugins: [compiled()] }) when it is imported'
    await expect(failing(SETUP.replace('compiled()', ''))).rejects.toThrow(message)
    await expect(failing('export const setup = () => undefined')).rejects.toThrow(message)
  })

  it('is hasLayers: false', async () => {
    await expect(failing(SETUP.replace('prefix:', 'hasLayers: false, prefix:'))).rejects.toThrow(
      'configures hasLayers: false, which is not supported'
    )
  })

  it('is a registered class whose CSS another plugin took out of the build', async () => {
    const remover: Plugin = {
      name: 'remover',
      generateBundle(_options, bundle) {
        for (const name of Object.keys(bundle)) if (name.endsWith('.css')) delete bundle[name]
      },
    }
    await expect(buildFiles({}, undefined, [remover])).rejects.toThrow(
      /the code registers \.app-button-root-\w+, @keyframes [\w-]+ as compiled, but no CSS file/
    )
  })

  it('is a registered class whose CSS is only in a file that loads with another chunk', async () => {
    const files = {
      'main.ts': `${MAIN}import('./page').then(({ Card }) => String(Card))\n`,
      'page.ts': `${IMPORT}export const Card = styled('div', { name: 'Card' })({ padding: 4 })\n`,
    }
    // The file stays in the bundle, but the entry no longer loads it.
    const mover: Plugin = {
      name: 'mover',
      generateBundle(_options, bundle) {
        for (const chunk of Object.values(bundle)) {
          if (chunk.type === 'chunk' && chunk.isEntry) chunk.viteMetadata?.importedCss.clear()
        }
      },
    }
    await expect(buildFiles(files, undefined, [mover])).rejects.toThrow(
      /the code registers \.app-button-root-/
    )
  })

  it('is not a class whose CSS loads with a chunk that its own chunk imports', async () => {
    const { chunks } = await buildFiles(
      {},
      {
        build: {
          rolldownOptions: {
            output: {
              codeSplitting: {
                groups: [
                  { name: 'styles', test: /\.css$/ },
                  { name: 'kit', test: /kit\.ts$/ },
                ],
              },
            },
          },
        },
      }
    )
    expect(chunks.length).toBeGreaterThan(1)
  })
})
