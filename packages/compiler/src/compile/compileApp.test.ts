import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import loadCompiled from '../loader'
import { removeApp, SETUP, writeApp } from '../vitest.app'
import { type AppEntry, compileApp, type CompileAppOptions } from './compileApp'

const source = (file: string): string => fileURLToPath(new URL(file, import.meta.url))

const RUNTIME = '@umber-style/turbopack-next/runtime'

const IMPORT = `import { styled } from '@umber-style/react'\n`

/** A module with one component, exported as `name`. */
const component = (name: string, style = `{ top: 1 }`): string =>
  `${IMPORT}export const ${name} = styled('i', { name: '${name}' })(${style})\n`

const TSCONFIG = JSON.stringify({
  compilerOptions: {
    // As Next.js writes it: the paths hold for the imports of .js files too.
    allowJs: true,
    paths: {
      '@umber-style/react': [source('../../../react/src/index.ts')],
      [RUNTIME]: [source('../runtime.ts')],
      '@kit/*': ['./kit/*'],
    },
  },
})

const roots: string[] = []

/** An app of `files`, with a setup module that its page imports. */
function writeNextApp(files: Record<string, string>): string {
  const root = writeApp({
    'tsconfig.json': TSCONFIG,
    'setup.ts': SETUP.replace('@umber-style/vite-react/runtime', RUNTIME),
    'page.ts': `import './setup'\n`,
    ...files,
  })
  roots.push(root)
  return root
}

/** Puts React among the packages of the app in `root`, as JSX is read with it. */
function linkReact(root: string): void {
  const packages = path.join(root, 'node_modules')
  mkdirSync(packages)
  symlinkSync(source('../../node_modules/react'), path.join(packages, 'react'), 'junction')
}

/** Compiles the app in `root` with the entries `entries`, and reads what was written. */
async function compile(
  root: string,
  entries: readonly (string | { file: string; parents: readonly string[] })[] = ['page.ts'],
  more: Partial<CompileAppOptions> = {}
) {
  const out = path.join(root, '.umber')
  const warn = vi.fn<(message: string) => void>()
  const info = vi.fn<(message: string) => void>()
  const resolved: AppEntry[] = entries.map((entry) => {
    const { file, parents } = typeof entry === 'string' ? { file: entry, parents: [] } : entry
    return {
      file: path.join(root, file),
      parents: parents.map((parent) => path.join(root, parent)),
    }
  })
  const version = await compileApp({
    root,
    out,
    entries: resolved,
    binding: '@umber-style/react',
    umbrellas: ['umber-style/react'],
    runtime: RUNTIME,
    warn,
    info,
    ...more,
  })
  /** The code that the loader gives for the module `file`. */
  const read = (file: string): string => {
    const resourcePath = path.join(root, file)
    const context = { resourcePath, getOptions: () => ({ out, version }) }
    return loadCompiled.call(context, readFileSync(resourcePath, 'utf8'))
  }
  const isCompiled = (file: string) => read(file) !== readFileSync(path.join(root, file), 'utf8')
  /** The CSS file that the code of the module `file` imports. */
  const readCss = (file: string): string => {
    const [, specifier] = /^import "([^"]+\.css)";$/m.exec(read(file)) as RegExpExecArray
    return readFileSync(path.resolve(root, path.dirname(file), specifier), 'utf8')
  }
  return { out, version, warn, info, read, isCompiled, readCss }
}

afterEach(() => {
  for (const root of roots.splice(0)) removeApp(root)
})

describe('compileApp', () => {
  it('writes a CSS file for each module of components, and code that imports it and registers its classes', async () => {
    const root = writeNextApp({
      'page.ts': `import './setup'\nimport './ui/kit'\nimport './plain'\nimport './none'\n`,
      'ui/kit.ts': `${component('Box', `{ color: 'red' }`)}export const Line = styled('b', { name: 'Line' })(({ theme }) => ({ color: theme.palette.primary }))\n`,
      'plain.ts': `export const styled = 1\n`,
      // It calls styled, and exports no component.
      'none.ts': `${IMPORT}export const tag = () => styled('i')\n`,
    })
    const { out, read, readCss, isCompiled, warn, info } = await compile(root)
    expect(readCss('ui/kit.ts')).toMatch(
      /\.app-box-root-\w+\{color:red;\}[^]*\.app-line-root-\w+\{color:var\(--app-palette-primary\);\}/
    )
    const code = read('ui/kit.ts')
    expect(code).toMatch(/^import "\.\.\/\.umber\/kit\.ts-\w+\.css";$/m)
    expect(code).toContain(
      `import { registerLinked as __umberRegister, withPlan as __umberPlan } from "${RUNTIME}";`
    )
    expect(code).toMatch(
      /__umberRegister\(\["app-box-root-\w+","app-line-root-\w+"\],\[\],\["--app-palette-primary"\]\);\n$/
    )
    expect(code.match(/__umberPlan\(\/\* @__PURE__ \*\/ styled/g)).toHaveLength(2)
    expect([isCompiled('plain.ts'), isCompiled('none.ts')]).toEqual([false, false])
    expect(readFileSync(path.join(out, '.gitignore'), 'utf8')).toBe('*\n')
    expect(warn).not.toHaveBeenCalled()
    expect(info).not.toHaveBeenCalled()
  })

  it('gives the setup module the file with the order of the layers, and the variables of every file', async () => {
    const root = writeNextApp({
      'page.ts': `import './setup'\nimport './kit'\n`,
      'kit.ts': component('Line', `({ theme }) => ({ color: theme.palette.primary })`),
    })
    const { read, readCss } = await compile(root)
    expect(readCss('setup.ts')).toMatch(/^@layer [\w, -]+;$/)
    const code = read('setup.ts')
    expect(code).toMatch(/^import "\.\/\.umber\/setup\.ts-\w+\.css";$/m)
    expect(code).toContain(`import { registerLinked as __umberRegister } from "${RUNTIME}";`)
    expect(code).toContain('__umberRegister([], [], ["--app-palette-primary"]);')
  })

  it('leaves out what a page may load by import() alone, also a module that another page has from its start', async () => {
    const root = writeNextApp({
      'layout.ts': `import './shell'\n`,
      'page.ts': `import './setup'\nimport './both'\nimport('./lazy')\nimport('./shell')\n`,
      'other.ts': `import('./both')\n`,
      'shell.ts': component('Shell'),
      'both.ts': component('Both'),
      'lazy.ts': `import './deep'\n${component('Lazy')}`,
      'deep.ts': component('Deep'),
    })
    // A layout is an entry of its own, and a parent of the pages around which it is.
    const page = { file: 'page.ts', parents: ['layout.ts'] }
    const { isCompiled } = await compile(root, ['layout.ts', page, 'other.ts'])
    // A layout loads with its page, so what it imports is there from the start.
    expect(isCompiled('shell.ts')).toBe(true)
    expect(['both.ts', 'lazy.ts', 'deep.ts'].map(isCompiled)).toEqual([false, false, false])
    const alone = await compile(root, ['layout.ts', page])
    expect(alone.isCompiled('both.ts')).toBe(true)
  })

  it('follows nothing from a module that cannot be transformed', async () => {
    const root = writeNextApp({
      'page.ts': `import './setup'\nimport './kit'\n`,
      'kit.ts': component('Box'),
      'broken.ts': `import './kit'\nexport const = \n`,
    })
    const { isCompiled } = await compile(root, ['page.ts', 'broken.ts'])
    expect(isCompiled('kit.ts')).toBe(true)
  })

  it('compiles a module that imports CSS, with a PostCSS config that only the bundler can read', async () => {
    const root = writeNextApp({
      'page.ts': `import './setup'\nimport './card'\n`,
      'postcss.config.mjs': `export default { plugins: ['@none/of-vite'] }\n`,
      'card.ts': `import './plain.css'\nimport styles from './card.module.css'\n${component('Card')}export const frame = styles.frame\n`,
      'plain.css': '.plain { top: 1px }',
      'card.module.css': '.frame { top: 2px }',
    })
    const { warn, info, read } = await compile(root)
    expect(warn).not.toHaveBeenCalled()
    expect(info).not.toHaveBeenCalled()
    expect(read('card.ts')).toContain('__umberPlan(')
  })

  it('tells what stays at run time: a module that cannot run, and a component with no plan', async () => {
    const root = writeNextApp({
      'page.ts': `import './setup'\nimport './window'\nimport './wide'\n`,
      'window.ts': `${component('Window')}window.name\n`,
      'wide.ts': component('Wide', `{ top: typeof window === 'undefined' ? 1 : 2 }`),
    })
    const { warn, info, isCompiled, read } = await compile(root)
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      'window.ts stays at run time: it cannot run in Node (window is not defined).'
    )
    expect(isCompiled('window.ts')).toBe(false)
    expect(info).toHaveBeenCalledExactlyOnceWith(
      expect.stringContaining('Wide of wide.ts (it depends on typeof window)')
    )
    expect(read('wide.ts')).not.toContain('__umberPlan(')
  })

  it('runs the modules with what the bundler puts in place, and resolves the paths of tsconfig', async () => {
    const root = writeNextApp({
      'page.ts': `import './setup'\nimport './kit/box'\n`,
      'kit/box.ts': `import { color } from '@kit/color'\n${component('Box', `{ color }`)}`,
      'kit/color.ts': `export const color = process.env.SHADE\n`,
    })
    const { readCss } = await compile(root, ['page.ts'], {
      define: { 'process.env.SHADE': '"tomato"' },
    })
    expect(readCss('kit/box.ts')).toContain('{color:tomato;}')
  })

  it('reads a module with JSX', async () => {
    const root = writeNextApp({
      'page.ts': `import './setup'\nimport './kit'\n`,
      'kit.tsx': `${component('Box')}export const Mark = () => <Box />\n`,
    })
    linkReact(root)
    const { isCompiled, warn } = await compile(root)
    expect(warn).not.toHaveBeenCalled()
    expect(isCompiled('kit.tsx')).toBe(true)
  })

  it('compiles what a page with JSX in a .js file imports, and a component with JSX in its own .js file', async () => {
    const root = writeNextApp({
      'page.js': `import './setup'\nimport { Box, Label } from './kit'\nexport default () => <Box><Label /></Box>\n`,
      'kit.js': `${component('Box')}export const Label = () => <Box>Text</Box>\n`,
    })
    linkReact(root)
    const { readCss, warn } = await compile(root, ['page.js'])
    expect(readCss('kit.js')).toContain('{top:1px;}')
    expect(warn).not.toHaveBeenCalled()
  })

  it('writes the folder anew, and its version changes with what it wrote', async () => {
    const root = writeNextApp({})
    const first = await compile(root)
    const stale = path.join(first.out, 'stale.txt')
    writeFileSync(stale, '')
    expect((await compile(root)).version).toBe(first.version)
    expect(existsSync(stale)).toBe(false)
    const setup = path.join(root, 'setup.ts')
    writeFileSync(setup, readFileSync(setup, 'utf8').replace(`'app'`, `'other'`))
    const changed = await compile(root)
    expect(changed.version).not.toBe(first.version)
    expect(readdirSync(changed.out).filter((name) => name.endsWith('.txt'))).toHaveLength(1)
  })

  it('runs an installed package that the options name with the engine of the app', async () => {
    const root = writeNextApp({
      'setup.ts': SETUP.replace('@umber-style/vite-react/runtime', RUNTIME)
        .replace('@umber-style/react', 'kit')
        .replace(`prefix: 'app',`, ''),
      'page.ts': `import './setup'\nimport './box'\n`,
      'box.ts': component('Box'),
      'node_modules/kit/package.json': '{ "name": "kit", "type": "module", "main": "index.js" }',
      'node_modules/kit/index.js': `import { configure as configureEngine } from '@umber-style/react'
export const configure = (options) => configureEngine({ prefix: 'kit', ...options })\n`,
    })
    mkdirSync(path.join(root, 'node_modules/@umber-style'))
    const binding = path.join(root, 'node_modules/@umber-style/react')
    symlinkSync(source('../../../react'), binding, 'junction')
    const { readCss } = await compile(root, undefined, { packages: ['kit'] })
    expect(readCss('box.ts')).toContain('.kit-box-root-')
  })

  it('imports the run time by the path of its file in a module that cannot resolve its name', async () => {
    const { compilerOptions } = JSON.parse(TSCONFIG)
    const { [RUNTIME]: _runtime, ...paths } = compilerOptions.paths
    const root = writeNextApp({
      'tsconfig.json': JSON.stringify({ compilerOptions: { ...compilerOptions, paths } }),
      'setup.ts': SETUP.replace('@umber-style/vite-react/runtime', 'kit'),
      'page.ts': `import './setup'\nimport './box'\n`,
      'box.ts': component('Box'),
      'node_modules/kit/package.json': '{ "name": "kit", "type": "module", "main": "index.js" }',
      'node_modules/kit/index.js': `export { compiled } from '${RUNTIME}'\n`,
    })
    // Only the library has the package.
    mkdirSync(path.join(root, 'node_modules/kit/node_modules/@umber-style'), { recursive: true })
    symlinkSync(
      source('../../../turbopack-next'),
      path.join(root, 'node_modules/kit/node_modules', path.dirname(RUNTIME)),
      'junction'
    )
    const { read } = await compile(root, undefined, { packages: ['kit'] })
    for (const file of ['box.ts', 'setup.ts']) {
      const [, specifier] = /__umberRegister\b.* from "([^"]+)";$/m.exec(read(file)) ?? []
      expect(path.resolve(root, specifier)).toBe(source('../../../turbopack-next/src/runtime.ts'))
    }
  })

  it('throws when the app has no setup module', async () => {
    const root = writeNextApp({ 'page.ts': `export const page = 1\n` })
    await expect(compile(root)).rejects.toThrow(
      `no module that the entries of the build import uses compiled() of "${RUNTIME}"`
    )
  })
})
