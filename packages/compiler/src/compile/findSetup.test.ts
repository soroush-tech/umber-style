import { fileURLToPath } from 'node:url'
import type { InlineConfig, Plugin } from 'vite'
import type { UmberOptions } from '../vite'
import { buildApp, removeApp, SETUP, writeApp } from '../vitest.app'

const KIT = `import { styled } from '@umber-style/react'
export const Button = styled('button', { name: 'Button' })({ color: 'red' })
`

const USE = `import { Button } from './kit'\ndocument.title = String(Button)\n`

/** An entry that imports the setup module. */
const MAIN = `import './setup'\n${USE}`

const PAGE = (scripts: string) => `<!doctype html><html><head></head><body>${scripts}</body></html>`

const RUNTIME = '@umber-style/vite-react/runtime'

const roots: string[] = []

/** Builds an app of `files` whose `main.ts` does not import the setup module, unless `files` says so. */
function buildFiles(
  files: Record<string, string>,
  config?: InlineConfig,
  plugins?: Plugin[],
  options?: UmberOptions
) {
  const root = writeApp({ 'kit.ts': KIT, 'main.ts': USE, ...files })
  roots.push(root)
  return buildApp(root, config, plugins, options)
}

/** Expects that the setup module of an app of `files` is found, and so the prefix of the class. */
async function expectFound(...app: Parameters<typeof buildFiles>): Promise<void> {
  const { css } = await buildFiles(...app)
  expect(Object.values(css).join('')).toMatch(/\.app-button-root-\w+ ?{/)
}

beforeEach(() => {
  vi.stubEnv('NODE_ENV', 'production')
})

afterEach(() => {
  vi.unstubAllEnvs()
  for (const root of roots.splice(0)) removeApp(root)
})

describe('the entries that the setup module is found from', () => {
  it('are the module scripts of index.html, inline or with any kind of src', async () => {
    await expectFound({
      'index.html': PAGE('<script type="module">import "./main.ts"</script>'),
      'main.ts': MAIN,
    })
    await expectFound({
      'index.html': PAGE(
        `<!-- <script type="module" src="/gone.ts"></script> --><script>var a = 1</script>
<script type="module" src="https://example.com/far.js"></script><script src='./main.ts' type='module'></script>`
      ),
      'main.ts': MAIN,
    })
    await expectFound({
      'index.html': PAGE('<script type=module src=main.ts></script>'),
      'main.ts': MAIN,
    })
    await expectFound({
      'index.html': PAGE('<script type="module">import("./main.ts")</script>'),
      'main.ts': MAIN,
    })
  })

  it('are those of rolldownOptions.input: a script, a list and an object, and those of a library', async () => {
    const files = { 'main.ts': MAIN, 'other.ts': 'document.title = "other"\n' }
    for (const input of [
      'main.ts',
      ['other.ts', './main.ts'],
      { other: 'other.ts', app: 'main.ts' },
    ]) {
      await expectFound(files, { build: { rolldownOptions: { input } } })
    }
    await expectFound(
      {
        ...files,
        'pages/one.html': PAGE('<script type="module" src="../main.ts"></script>'),
      },
      { build: { rolldownOptions: { input: { one: 'pages/one.html' } } } }
    )
    const library = await buildFiles(files, {
      build: { lib: { entry: 'main.ts', formats: ['es'] } },
    })
    expect(library.css).toEqual({ 'app.css': expect.stringMatching(/\.app-button-root-\w+ ?{/) })
  })
})

describe('the way to the setup module', () => {
  it('goes through static imports, exports, a dynamic import and a glob, also in a circle', async () => {
    await expectFound({
      'main.ts': `import './one'\n${USE}`,
      'one.ts': `import './main'\nimport './style.css'\nexport * from './two'\n`,
      'style.css': '',
      'two.ts': `export const load = () => import('./pages/three')\n`,
      'pages/three.ts': `export const all = import.meta.glob('../late/*.ts')\n`,
      'late/four.ts': `import '../setup'\n`,
    })
  })

  it('goes through an alias and a module of a plugin, and the run time may have another name', async () => {
    const virtual: Plugin = {
      name: 'virtual-start',
      resolveId: (id) => (id === 'virtual:start' ? '\0start' : undefined),
      load: (id) => (id === '\0start' ? `import '#own/setup'` : undefined),
    }
    const alias: Plugin = {
      name: 'own-alias',
      enforce: 'pre',
      resolveId(id, importer) {
        if (id === '#runtime') return this.resolve(RUNTIME, importer)
        return id === '#own/setup' ? this.resolve('/deep/setup.ts', importer) : undefined
      },
    }
    await expectFound(
      {
        'main.ts': `import 'virtual:start'\n${USE}`,
        'deep/setup.ts': SETUP.replace(RUNTIME, '#runtime'),
      },
      undefined,
      [virtual, alias]
    )
  })

  it('does not go into node_modules', async () => {
    await expect(
      buildFiles({
        'main.ts': `import './node_modules/kit/index.js'\n${USE}`,
        'node_modules/kit/index.js': SETUP,
      })
    ).rejects.toThrow('no module that the entries of the build import uses compiled()')
  })

  it('goes through the installed packages that the options name, for how they pass compiled on', async () => {
    const library = {
      'node_modules/@lib/kit/package.json': JSON.stringify({
        name: '@lib/kit',
        type: 'module',
        exports: { './compiled': './compiled.js' },
      }),
      'node_modules/@lib/kit/compiled.js': `export { compiled } from '${RUNTIME}'\n`,
    }
    const files = {
      'main.ts': MAIN,
      'setup.ts': SETUP.replace(RUNTIME, '@lib/kit/compiled'),
      ...library,
    }
    for (const packages of [['@lib/kit'], ['@lib/*']]) {
      await expectFound(files, undefined, undefined, { packages })
    }
    await expect(buildFiles(files)).rejects.toThrow(
      'When compiled comes from an installed package, name that package in the option packages.'
    )
  })

  it('takes no use in a package for the setup of the app', async () => {
    const files = {
      'main.ts': `import './node_modules/kit/index.js'\n${USE}`,
      'node_modules/kit/index.js': SETUP,
    }
    await expect(buildFiles(files, undefined, undefined, { packages: ['kit'] })).rejects.toThrow(
      'no module that the entries of the build import uses compiled()'
    )
  })

  it('goes on after a module that cannot be read in Node, which the build itself reads', async () => {
    const strange: Plugin = {
      name: 'strange',
      transform(_code, id) {
        if (id.endsWith('strange.ts') && this.environment.config.consumer === 'server') {
          throw new Error('only for a browser')
        }
      },
    }
    const files = { 'strange.ts': 'document.title = "strange"\n' }
    await expectFound({ ...files, 'main.ts': `import './strange'\n${MAIN}` }, undefined, [strange])
    await expect(
      buildFiles({ ...files, 'main.ts': `import './strange'\n${USE}` }, undefined, [strange])
    ).rejects.toThrow(/It could not read strange\.ts \(.*only for a browser/)
  })
})

describe('the use of compiled', () => {
  const importing = `import { compiled } from '${RUNTIME}'`

  it('may have another name, or be read from the whole module', async () => {
    const setups = [
      SETUP.replace('{ compiled }', '{ compiled as written }').replace('compiled()', 'written()'),
      SETUP.replace('{ compiled }', '* as runtime').replace('compiled()', 'runtime.compiled()'),
    ]
    for (const setup of setups) await expectFound({ 'main.ts': MAIN, 'setup.ts': setup })
  })

  it('is not its name in a comment or a string, a type, another export, or an import that nothing uses', async () => {
    await expectFound({
      'main.ts': `import './comment'\nimport './text'\nimport './type'\nimport './other'\nimport './unused'\n${MAIN}`,
      'comment.ts': `// ${importing}\n/* compiled() */\nexport {}\n`,
      'text.ts': `export const text = "${importing}; compiled()"\n`,
      'type.ts': `import type { CachePlugin } from '${RUNTIME}'\nexport const compiled: CachePlugin[] = []\n`,
      'other.ts': `import own, { withPlan } from './own'\nimport * as runtime from '${RUNTIME}'\nimport { withPlan as give } from '${RUNTIME}'\nexport const made = own(withPlan, give)\nexport const plan = runtime.withPlan\n`,
      'own.ts': `export const withPlan = 1\nexport default function compiled(value) { return value }\n`,
      'unused.ts': `${importing}\nexport const a = 1\n`,
    })
  })

  it('is where it is called, not where it is exported again, under any name', async () => {
    const from = (importLine: string) => SETUP.replace(importing, importLine)
    const ways: Record<string, string>[] = [
      {
        'tools.ts': `export { compiled } from '${RUNTIME}'\n`,
        'setup.ts': from(`import { compiled } from './tools'`),
      },
      {
        'tools.ts': `export * from '${RUNTIME}'\n`,
        'setup.ts': from(`import { compiled } from './tools'`),
      },
      {
        'tools.ts': `export { made as default }\nimport { compiled as made } from '${RUNTIME}'\n`,
        'setup.ts': from(`import compiled from './more'`),
        'more.ts': `export { default } from './tools'\nexport { a as b } from './kit2'\nexport * as c from './tools'\n`,
        'kit2.ts': 'export const a = 1\n',
      },
    ]
    for (const way of ways) await expectFound({ 'main.ts': MAIN, ...way })
  })
})

describe('what stops the build', () => {
  it('is an app where nothing uses compiled(), with what to add and what could not be read', async () => {
    await expect(buildFiles({})).rejects.toThrow(
      `no module that the entries of the build import uses compiled() of "${RUNTIME}": add it to the plugins of configure, as in configure({ plugins: [compiled()] }), and import that module from the entry.`
    )
    await expect(
      buildFiles({ 'index.html': PAGE('<script type="module" src="/typo.ts"></script>') })
    ).rejects.toThrow('It could not read /typo.ts (not found).')
  })

  it('is an app that cannot import the run time, whatever is named compiled in it', async () => {
    const binding = fileURLToPath(new URL('../../../react/src/index.ts', import.meta.url))
    await expect(
      buildFiles(
        { 'main.ts': `${USE}export const compiled = 1\n` },
        { resolve: { alias: { '@umber-style/react': binding } } }
      )
    ).rejects.toThrow('no module that the entries of the build import uses compiled()')
  })

  it('is an app where two modules use it, with their names', async () => {
    await expect(
      buildFiles({ 'main.ts': `import './again/setup'\n${MAIN}`, 'again/setup.ts': SETUP })
    ).rejects.toThrow(
      `more than one module uses compiled() of "${RUNTIME}": again/setup.ts, setup.ts.`
    )
  })
})
