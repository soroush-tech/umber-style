import { SourceMap, type SourceMapPayload } from 'node:module'
import { createConfiguredEngine } from '@umber-style/core/internal'
import type { InlineConfig, Plugin } from 'vite'
import { compiled } from '../runtime'
import type { UmberOptions } from '../vite'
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
function buildFiles(
  files: Record<string, string>,
  config?: InlineConfig,
  plugins?: Plugin[],
  options?: UmberOptions
) {
  const root = writeApp({ 'main.ts': MAIN, 'kit.ts': KIT, ...files })
  roots.push(root)
  return buildApp(root, config, plugins, options)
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

describe('.vite/umber.json', () => {
  const page = (name: string) =>
    `${IMPORT}export const ${name} = styled('div', { name: '${name}' })({ padding: 4 })\n`

  it('says what each CSS file holds: the classes, the animations and the variables that its chunk registers', async () => {
    const { js, styles } = await buildFiles({
      'main.ts': `${MAIN}import './plain.css'\nimport('./one').then(({ One }) => String(One))\n`,
      'one.ts': page('One'),
      'plain.css': 'b { top: 0 }',
    })
    const lists = Object.values(styles).map(({ classes, keyframes, variables }) => [
      classes,
      keyframes,
      variables,
    ])
    expect(Object.keys(styles).sort()).toEqual(['index.css', 'one.css'])
    expect(lists).toHaveLength(2)
    expect(readRegistered(js)).toEqual(expect.arrayContaining(lists))
    expect(styles['index.css'].variables).toEqual(['--app-palette-primary'])
    expect(styles['one.css'].classes).toEqual([expect.stringMatching('^app-one-root-')])
  })

  it('has no file that holds no base, and is there also when no file does', async () => {
    const { css, styles } = await buildFiles({
      'main.ts': `import './setup'\nimport './plain.css'\n`,
      'plain.css': 'b { top: 0 }',
    })
    expect(Object.keys(css)).toEqual(['index.css'])
    expect(styles).toEqual({})
  })
})

/** The calls of `withPlan` in `js`: the start of the component, and the class names with what is after them. */
function readPlans(js: string): string[] {
  return [...js.matchAll(/withPlan\((.*?), "\w+", "([^"]*)"(, \d+)?\)/gs)].map(
    ([, , names, propsFrom = '']) => names.replaceAll(/-\w{5,}(?= |$)/g, '') + propsFrom
  )
}

describe('the plan of a component', () => {
  /** Builds `kit`, whose exports are all used by an entry that takes them by name. */
  const buildKit = (kit: string, names: string, files: Record<string, string> = {}) =>
    buildFiles({
      'kit.ts': kit,
      'main.ts': `import './setup'\nimport ${names} from './kit'\ndocument.title = String([${names.replaceAll(/[{}]/g, '')}])\n`,
      ...files,
    })
  const CARD = `styled('i', { name: 'Card' })({ top: 1 }, ({ size }) => ({ left: size }))`

  it('is given to it in the code, with the index of the first style that reads props', async () => {
    const { js, warnings } = await buildFiles({})
    expect(readPlans(js)).toEqual(['app-button-root, 3'])
    expect(warnings).toEqual([])
  })

  it('goes with every way to export a const, and a const with two names has one', async () => {
    const { js } = await buildKit(
      `${IMPORT}export const One = styled.i({ top: 1 })
const Two = styled('i', { name: 'Two' })({ top: 2 })
const Three = styled('i', { name: 'Three' })({ top: 3 })
export { Two, Three as Drei, Three as Trois }
export default styled('i', { name: 'Four' })({ top: 4 })\n`,
      'Four, { One, Two, Drei, Trois }'
    )
    expect(readPlans(js)).toEqual(['app', 'app-two-root', 'app-three-root', 'app-four-root'])
  })

  it('does not keep a component that nothing uses, in the code or in the CSS', async () => {
    const { css, js } = await buildFiles({})
    expect(js).toContain('"Button"')
    expect(js).not.toContain('Unused')
    expect(css['index.css']).not.toContain('unused')
  })

  it('keeps a call of another function named styled, which may do something else', async () => {
    const { js } = await buildFiles({
      'own.ts': `import { styled as make } from '@umber-style/react'
export const tags = []
export function styled(tag) { tags.push(tag); return make(tag, { name: 'Own' })({ top: 1 }) }\n`,
      'local.ts': `import { styled } from './own'\nexport const Mine = styled('u')\n`,
      'main.ts': `${MAIN}import './local'\nimport { tags } from './own'\ndocument.title = tags.join()\n`,
    })
    expect(js).toMatch(/^\s*styled\("u"\);$/m)
    expect(js).not.toContain('Unused')
  })

  it('stays with a component of a set-up that asks for the window', async () => {
    const setup = `const nonce = typeof window === 'undefined' ? undefined : window.name\n${SETUP}`
    const { js, warnings } = await buildFiles({ 'setup.ts': setup })
    expect(readPlans(js)).toHaveLength(1)
    expect(warnings).toEqual([])
  })

  it('stays with a component beside code of its module that asks for the window', async () => {
    const { js, warnings } = await buildKit(
      `${IMPORT}export const Card = ${CARD}\nexport const open = () => typeof window !== 'undefined' && window.open()\n`,
      '{ Card, open }'
    )
    expect(readPlans(js)).toEqual(['app-card-root, 2'])
    expect(warnings).toEqual([])
  })

  it('is left out where the base could differ in a browser, with one line that says so for the build', async () => {
    const { css, js, warnings } = await buildKit(
      `${IMPORT}import { isWide } from './window'
export const Card = ${CARD}
export let Tag = styled('i', { name: 'Tag' })({ top: isWide ? 1 : 2 })\n`,
      '{ Card, Tag, Mode, Named, Later }',
      {
        'window.ts': `export * from './deep'\n`,
        'deep.ts': `export const isWide = typeof window !== 'undefined'\n`,
        'main.ts': `import './setup'
import { Card, Tag } from './kit'
import { Mode, Named, Later, Hot } from './more'
import { Host } from './host'
import { Far } from './far'
document.title = String([Card, Tag, Mode, Named, Later, Hot, Host, Far])\n`,
        'host.ts': `${IMPORT}import os from 'node:os'
export const Host = styled('i', { name: 'Host' })({ top: os.EOL ? 1 : 2 })\n`,
        'place.ts': `export const place = import.meta.url.length\n`,
        'far.ts': `${IMPORT}import { place } from './place'
export const Far = styled('i', { name: 'Far' })({ top: place })\n`,
        'more.ts': `${IMPORT}export const Mode = styled('i', { name: 'Mode' })({ top: import.meta.env.SSR ? 1 : 2 })
export const Named = styled('i')('own', { top: 3 })
export const Hot = styled('i', { name: 'Hot' })({ top: import.meta.hot ? 1 : 2 })
export let Later = styled('i')({ top: 4 })\n`,
      }
    )
    expect(readPlans(js)).toEqual([])
    expect(css['index.css']).toContain('.app-card-root-')
    expect(warnings).toEqual([
      expect.stringContaining(
        'the browser still works out the class of 8 compiled export(s), whose CSS is in a file: '
      ),
    ])
    for (const text of [
      'Card of kit.ts (it depends on typeof window in deep.ts)',
      'Host of host.ts (it depends on the Node module os)',
      'Mode of more.ts (it depends on env.SSR)',
      'Hot of more.ts (it depends on import.meta.hot)',
      'Far of far.ts (it depends on import.meta.url in place.ts)',
      'Named of more.ts (its styles hold a class name)',
      'Later of more.ts (it is not a const of its module)',
    ]) {
      expect(warnings[0]).toContain(text)
    }
  })
})

describe('a module that imports a CSS file', () => {
  it('is compiled as any other, and the file is in the build as before', async () => {
    const { css, js, warnings } = await buildFiles({
      'kit.ts': `import './kit.css'\n${KIT}`,
      'kit.css': '.plain { top: 1px }',
    })
    expect(css['index.css']).toContain('.app-button-root-')
    expect(css['index.css']).toContain('.plain')
    expect(js).toContain('withPlan(')
    expect(warnings).toEqual([])
  })

  it('keeps the class of a component whose style reads a class name of a CSS module to the browser', async () => {
    const card = (name: string, key: string) =>
      `export const ${name} = styled('i', { name: '${name}' })({ [${key}]: { top: 1 } })\n`
    const { css, js, warnings } = await buildFiles({
      'main.ts': `import './setup'
import { Free, Inside } from './card'
import { Deep } from './deep'
document.title = [Free, Inside, Deep].join()
`,
      'card.ts': `${IMPORT}import styles from './card.module.css'
export const names = styles.frame
${card('Free', `'&:hover'`)}${card('Inside', "'.' + styles.frame + ' &'")}`,
      'card.module.css': '.frame { top: 2px }',
      'names.ts': `import styles from './card.module.css'\nexport const frame = styles.frame\n`,
      'deep.ts': `${IMPORT}import { frame } from './names'\n${card('Deep', "'.' + frame + ' &'")}`,
    })
    for (const name of ['free', 'inside', 'deep']) {
      expect(css['index.css']).toContain(`.app-${name}-root-`)
    }
    expect(js.match(/withPlan\(.*styled\(/g)).toHaveLength(1)
    expect(warnings).toEqual([
      expect.stringContaining(
        'Inside of card.ts (it depends on the CSS file ./card.module.css), Deep of deep.ts (it depends on a CSS file that names.ts imports)'
      ),
    ])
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

  it('is a setup module that cannot run in Node, with what to do', async () => {
    await expect(failing(`${SETUP}window.name`)).rejects.toThrow(
      'the setup module "setup.ts" cannot run in Node: window is not defined. If the file also has code that needs a browser, such as the code that mounts the app, move configure({ plugins: [compiled()] }) to a file of its own'
    )
  })

  it('is a configure in a function that the setup module does not call, and it works when it does', async () => {
    const setup = `${SETUP.replace('configure({', 'export function setup() { configure({')}}\n`
    const files = { 'main.ts': `import { setup } from './setup'\nsetup()\n${MAIN}` }
    await expect(buildFiles({ ...files, 'setup.ts': setup })).rejects.toThrow(
      'the setup module "setup.ts" uses compiled(), but importing it does not configure the default style with it. When configure is in a function, as in export function setup() { configure(...) }, call that function at the end of the same file: setup().'
    )
    const { css, js } = await buildFiles({ ...files, 'setup.ts': `${setup}setup()\n` })
    expect(css['index.css']).toContain('.app-button-root-')
    expect(readRegistered(js)).toHaveLength(1)
  })

  it('is not a configure of an installed package that the options name, with a prefix of its own', async () => {
    const files = {
      'setup.ts': SETUP.replace('@umber-style/react', 'kit').replace(`prefix: 'app',`, ''),
      'node_modules/kit/package.json': '{ "name": "kit", "type": "module", "main": "index.js" }',
      'node_modules/kit/index.js': `import { configure as configureEngine } from '@umber-style/react'
export const configure = (options) => configureEngine({ prefix: 'kit', ...options })\n`,
    }
    const { css, js } = await buildFiles(files, undefined, undefined, { packages: ['kit'] })
    expect(css['index.css']).toContain('.kit-button-root-')
    expect(readRegistered(js)).toHaveLength(1)
  })

  it('is not an app on an installed platform package, by its own name or through umber-style', async () => {
    const manifest = (name: string, exports: string) =>
      `{ "name": "${name}", "type": "module", "exports": ${exports} }`
    for (const entry of ['react-umber', 'umber-style/react']) {
      const use = (code: string) => code.replaceAll("'@umber-style/react'", `'${entry}'`)
      const { css, js } = await buildFiles({
        'setup.ts': use(SETUP),
        'kit.ts': use(KIT),
        'node_modules/react-umber/package.json': manifest('react-umber', '"./index.js"'),
        'node_modules/react-umber/index.js': `export * from '@umber-style/react'\n`,
        'node_modules/umber-style/package.json': manifest(
          'umber-style',
          '{ "./react": "./react.js" }'
        ),
        'node_modules/umber-style/react.js': `export * from 'react-umber'\n`,
      })
      expect(css['index.css'], entry).toContain('.app-button-root-')
      expect(readRegistered(js), entry).toHaveLength(1)
      // The call of its `styled` is known to do nothing else.
      expect(js, entry).not.toContain('Unused')
    }
  })

  it('is a configure over an engine of its own, which ignores compiled()', async () => {
    const setup = SETUP.replace('configure,', 'configure, createStyle,')
      .replace('import { configure }', 'import { configure, createStyle }')
      .replace('prefix:', `engine: createStyle({ prefix: 'own' }).engine, prefix:`)
    await expect(failing(setup)).rejects.toThrow(
      'with no engine or cache of its own. When configure comes from an installed package, name that package in the option packages.'
    )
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

  it('loads with a chunk that also imports what is not in the build', async () => {
    const { css, chunks } = await buildFiles(
      { 'main.ts': `import 'outside'\n${MAIN}` },
      { build: { rolldownOptions: { external: ['outside'] } } }
    )
    expect(chunks[0].imports).toContain('outside')
    expect(css['index.css']).toContain('.app-button-root-')
  })
})
