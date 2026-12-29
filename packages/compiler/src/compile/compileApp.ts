import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { hashString } from '@umber-style/core/internal'
import { MagicString } from 'magic-string'
import { normalizePath, parseAst, type Plugin, resolveConfig, transformWithOxc } from 'vite'
import { nameOutput } from '../loader'
import type { CompiledBase } from './extractBase'
import { type GraphOptions, type ModuleGraph, openModuleGraph } from './moduleGraph'
import { joinBases, toArguments, WITH_PLAN } from './registration'
import { createModuleTransformer, describeUnplanned, STYLED_CALL } from './transformModule'

/** An entry of the app: a module that the framework loads by itself. */
export interface AppEntry {
  /** Its file. */
  readonly file: string
  /** The files of the entries that are always loaded with it, such as the layouts around a page. */
  readonly parents: readonly string[]
}

/** What `compileApp` needs to know of the app. */
export interface CompileAppOptions extends GraphOptions {
  readonly root: string
  readonly entries: readonly AppEntry[]
  /** The folder that is written: whatever is in it goes. */
  readonly out: string
  /** What the bundler puts in place of an expression (`process.env.NAME`), as text of code. */
  readonly define?: Readonly<Record<string, string>>
  /** Told what stays at run time, and why. */
  readonly warn: (message: string) => void
  readonly info: (message: string) => void
}

/** Lets the `.js` files of the app have JSX, which Next.js takes and Vite does not. */
const jsxInJs: Plugin = {
  name: 'umber-style:jsx-in-js',
  enforce: 'pre',
  transform(code, id) {
    if (!/\.[cm]?js$/.test(id) || id.includes('/node_modules/')) return undefined
    return transformWithOxc(code, id, { lang: 'jsx', jsx: { runtime: 'automatic' } })
  },
}

/**
 * The modules that a page may load without having them from its start: those that only an `import()` leads to.
 * Their CSS files arrive after the style elements of the engine, where a base wins over a class made from props.
 */
function findLate(graph: ModuleGraph, entries: readonly AppEntry[]): Set<string> {
  const late = new Set<string>()
  for (const { file, parents } of entries) {
    const direct = new Set([file, ...parents])
    // A set also gives what is added to it while it is read.
    for (const id of direct) for (const next of graph.listImports(id).direct) direct.add(next)
    const all = new Set([file])
    for (const id of all) {
      const { direct: own, lazy } = graph.listImports(id)
      for (const next of [...own, ...lazy]) all.add(next)
      if (!direct.has(id)) late.add(id)
    }
  }
  return late
}

/** The import of `file` in the module `id`, as text of code: a relative path, never the name of a package. */
function toSpecifier(id: string, file: string): string {
  const from = normalizePath(path.relative(path.dirname(id), file))
  return JSON.stringify(from.startsWith('../') ? from : `./${from}`)
}

/**
 * Compiles an app for a build tool that has no plugins, before it builds: writes a CSS file for each module of
 * components, and the code of the module that imports it, which `loadCompiled` gives the tool. Returns the text
 * that changes with what was written. Throws what `openModuleGraph` throws.
 */
export async function compileApp(options: CompileAppOptions): Promise<string> {
  const { root, out, define, runtime, warn, info } = options
  const entries = options.entries.map(({ file, parents }) => ({
    file: normalizePath(file),
    parents: parents.map((parent) => normalizePath(parent)),
  }))
  rmSync(out, { recursive: true, force: true })
  mkdirSync(out, { recursive: true })
  // It is made anew by each build, so no version control should have it.
  writeFileSync(path.join(out, '.gitignore'), '*\n')
  const config = await resolveConfig(
    {
      root,
      configFile: false,
      logLevel: 'silent',
      define,
      plugins: [jsxInJs],
      // The bundler writes the CSS of the app. Its config for PostCSS may have a form that only the bundler reads.
      css: { postcss: {} },
      resolve: { tsconfigPaths: true },
    },
    'build',
    'production',
    'production'
  )
  const graph = await openModuleGraph(config, options, {
    entries: entries.map(({ file }) => file),
    parse: (code) => parseAst(code),
  })
  const written: string[] = []
  /** `end` gives the code after the import of the CSS file, for the import of the run time. */
  const save = async (
    id: string,
    source: string,
    text: MagicString,
    css: string,
    end: (from: string) => string
  ) => {
    const name = `${path.basename(id)}-${hashString(id)}.css`
    writeFileSync(path.join(out, name), css)
    // An app may have the package only through a component library, or a module be in a package without it.
    const from = (await graph.canImportRuntime(id))
      ? JSON.stringify(runtime)
      : toSpecifier(id, graph.runtimeId)
    text.append(`\nimport ${toSpecifier(id, path.join(out, name))};\n${end(from)}`)
    writeFileSync(path.join(out, nameOutput(id, source)), text.toString())
    written.push(id, css, text.toString())
  }
  try {
    const transformer = createModuleTransformer(graph, root, [
      options.binding,
      ...options.umbrellas,
    ])
    const late = findLate(graph, entries)
    const all: CompiledBase[] = []
    const unplanned: string[] = []
    for (const id of graph.listModules()) {
      if (late.has(id) || id === graph.setupId) continue
      const source = readFileSync(id, 'utf8')
      if (!STYLED_CALL.test(source)) continue
      const exports = await transformer.findBases(id, warn)
      if (exports.length === 0) continue
      const bases = exports.map(({ base }) => base)
      const text = new MagicString(source)
      const program = parseAst(source, { lang: /\.[cm]?ts$/.test(id) ? 'ts' : 'tsx' })
      unplanned.push(...transformer.writePlans(text, source, id, program, exports))
      await save(
        id,
        source,
        text,
        bases.map(({ css }) => css).join('\n'),
        (from) =>
          `import { registerLinked as __umberRegister, withPlan as ${WITH_PLAN} } from ${from};\n__umberRegister(${toArguments(bases)});\n`
      )
      all.push(...bases)
    }
    // The setup module is on every page, so its CSS file is the first: it puts the files in front of the style
    // elements. A browser never loads a module of server components, so it is told here what their files read.
    const source = readFileSync(graph.setupId, 'utf8')
    await save(
      graph.setupId,
      source,
      new MagicString(source),
      graph.engine.cache.layerOrder,
      (from) =>
        `import { registerLinked as __umberRegister } from ${from};\n__umberRegister([], [], ${JSON.stringify(joinBases(all).variables)});\n`
    )
    if (unplanned.length > 0) info(describeUnplanned(unplanned))
  } finally {
    await graph.close()
  }
  return hashString(written.join('\n'))
}
