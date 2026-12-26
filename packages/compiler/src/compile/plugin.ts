import path from 'node:path'
import { isStyledTag } from '@umber-style/core/internal'
import { MagicString } from 'magic-string'
import { type ESTree, normalizePath, type Plugin, type ResolvedConfig, type Rolldown } from 'vite'
import type { CompiledStyles } from '../runtime'
import { findEnvironmentRead, readDependencies } from './environment'
import { type CompiledBase, createBaseExtractor } from './extractBase'
import { findComponent } from './findComponent'
import { readMessage } from './findSetup'
import { type GraphOptions, type ModuleGraph, openModuleGraph } from './moduleGraph'
import {
  type CompiledExport,
  createRegistration,
  findMissing,
  findRegistrations,
  joinBases,
  toArguments,
  WITH_PLAN,
} from './registration'

/** What a package of one binding gives the plugin. */
export interface CompilePluginOptions extends GraphOptions {
  /** The name of the plugin, which Vite puts in front of its warnings and errors. */
  name: string
}

/** A call of `styled`, in any of its forms. */
const STYLED_CALL = /\bstyled\s*[.(`<]/

/** A virtual module, a module with a query, and a module of an installed package: none is run. */
const SKIPPED_ID = /(?:^\0)|\?|\/node_modules\//

/** The ids of the virtual modules start with it. */
const VIRTUAL = 'virtual:umber-style/'

const RUNTIME_ID = `${VIRTUAL}runtime`

/** The file that says what each CSS file holds, beside the manifest of Vite: `leaveOut` of the run time takes it. */
const STYLES_FILE = '.vite/umber.json'

/**
 * The CSS files that are there when `chunk` runs: its own, and those of the chunks it imports. A file of a
 * chunk that is imported later is not one of them.
 */
function listCss(bundle: Rolldown.OutputBundle, chunk: Rolldown.OutputChunk): Set<string> {
  const names = new Set([chunk.fileName])
  const css = new Set<string>()
  // A set also gives what is added to it while it is read.
  for (const name of names) {
    const file = bundle[name]
    if (file?.type !== 'chunk') continue
    for (const imported of file.imports) names.add(imported)
    file.viteMetadata?.importedCss.forEach((cssName) => css.add(cssName))
  }
  return css
}

/** The text of the CSS files of `bundle`: those that `names` has, or all. */
function readCss(bundle: Rolldown.OutputBundle, names?: ReadonlySet<string>): string {
  return Object.values(bundle)
    .map((file) =>
      file.type === 'asset' &&
      file.fileName.endsWith('.css') &&
      (names === undefined || names.has(file.fileName))
        ? String(file.source)
        : ''
    )
    .join('\n')
}

/** What each CSS file of `bundle` holds of `bases`, by its name. A file that holds none is left out. */
function listStyles(bundle: Rolldown.OutputBundle, bases: readonly CompiledBase[]): CompiledStyles {
  const names = Object.keys(bundle).filter((name) => name.endsWith('.css'))
  return Object.fromEntries(
    names.flatMap((name) => {
      const css = readCss(bundle, new Set([name]))
      const held = bases.filter((base) => findMissing([base], css).length === 0)
      return held.length > 0 ? [[name, joinBases(held)]] : []
    })
  )
}

/** The plugin of one environment of the build, whose hooks share the state of that build. */
function createEnvironmentPlugin(options: CompilePluginOptions, config: ResolvedConfig): Plugin {
  let graph: ModuleGraph
  let extractBase: ReturnType<typeof createBaseExtractor>
  /** The modules with a compiled export, by the number in their registration. */
  const modules: { id: string; exports: CompiledExport[] }[] = []
  /** The CSS files, by id. */
  const files = new Map<string, { css: string; scope: [id: string, name: string] }>()
  /** What the chunks rendered so far register, by the id of the module that does. */
  const registered = new Map<string, readonly CompiledBase[]>()
  /** The exports that have a base and no plan, each with why. */
  const unplanned: string[] = []
  const bindings = [options.binding, ...options.umbrellas]

  /** The compiled exports of the module `id`; `report` is told of what stays at run time, and why. */
  const compileModule = async (
    id: string,
    report: (message: string) => void
  ): Promise<CompiledExport[]> => {
    const file = normalizePath(path.relative(config.root, id))
    let found: Record<string, unknown>
    try {
      found = await graph.run(id)
    } catch (error) {
      report(`${file} stays at run time: it cannot run in Node (${readMessage(error)}).`)
      return []
    }
    return Object.entries(found).flatMap(([name, value]) => {
      if (!isStyledTag(value)) return []
      try {
        const base = extractBase(value)
        if (base === undefined) return []
        return [{ name, cssId: `${VIRTUAL}${file}/${name}.css`, base }]
      } catch (error) {
        report(`${name} of ${file} stays at run time: ${readMessage(error)}.`)
        return []
      }
    })
  }

  /** Puts the plan of each of `exports` around what makes its component in `text`, the module `id` with the code `code`. */
  const writePlans = (
    text: MagicString,
    code: string,
    id: string,
    program: ESTree.Program,
    exports: readonly CompiledExport[]
  ): void => {
    const importedRead = graph.findImportedRead(id)
    // One component may have two names.
    const written = new Set<number>()
    for (const { name, base } of exports) {
      const { plan } = base
      const found = findComponent(program, name, bindings)
      const read =
        importedRead ?? (found && findEnvironmentRead(readDependencies(code, program, found.local)))
      if (typeof plan === 'string' || found === undefined || read !== undefined) {
        const file = normalizePath(path.relative(config.root, id))
        const problem = typeof plan === 'string' ? plan : 'it is not a const of its module'
        const reason = read ? `it depends on ${read}` : problem
        unplanned.push(`${name} of ${file} (${reason})`)
        continue
      }
      const { start, end, isStyledCall } = found
      if (written.has(start)) continue
      written.add(start)
      const { stamp, leading, propsFrom } = plan
      const values = [stamp, leading, propsFrom].filter((value) => value !== undefined)
      // Both calls only make a component, so the bundler drops them with an export that nothing uses.
      const pure = isStyledCall ? '/* @__PURE__ */ ' : ''
      text.appendRight(start, `/* @__PURE__ */ ${WITH_PLAN}(${pure}`)
      text.appendLeft(end, `, ${values.map((value) => JSON.stringify(value)).join(', ')})`)
    }
  }

  return {
    name: options.name,

    async buildStart({ input }) {
      try {
        graph = await openModuleGraph(config, options, {
          entries: Object.values(input),
          parse: (code) => this.parse(code),
        })
      } catch (error) {
        this.error(readMessage(error))
      }
      extractBase = createBaseExtractor(graph.engine)
    },

    resolveId(id) {
      if (id === RUNTIME_ID) return this.resolve(options.runtime, graph.runtimeImporter)
      return files.has(id) ? `\0${id}` : undefined
    },

    load(id) {
      const file = files.get(id.slice(1))
      if (file === undefined) return undefined
      // With `cssScopeTo`, Vite leaves the CSS out when the export is not rendered.
      return {
        code: file.css,
        moduleSideEffects: false,
        meta: { vite: { cssScopeTo: file.scope } },
      }
    },

    async transform(code, id) {
      if (SKIPPED_ID.test(id) || !STYLED_CALL.test(code)) return undefined
      const exports = await compileModule(id, (message) => this.warn(message))
      if (exports.length === 0) return undefined
      for (const { name, cssId, base } of exports) {
        files.set(cssId, { css: base.css, scope: [id, name] })
      }
      const index = modules.push({ id, exports }) - 1
      const text = new MagicString(code)
      writePlans(text, code, id, this.parse(code), exports)
      text.append(createRegistration(exports, RUNTIME_ID, index))
      return { code: text.toString(), map: text.generateMap({ hires: 'boundary' }) }
    },

    // A class is registered by the test that Vite puts its CSS to: whether the export is rendered. Only a
    // chunk of an ES module has its CSS in a file.
    renderChunk(code, _chunk, { format }, { chunks }) {
      const found = findRegistrations(code)
      if (found.length === 0) return null
      const text = new MagicString(code)
      for (const { start, end, index } of found) {
        const { id, exports } = modules[index]
        const rendered = new Set(
          Object.values(chunks).flatMap((chunk) => chunk.modules[id]?.renderedExports ?? [])
        )
        const kept = exports.filter(({ name }) => format === 'es' && rendered.has(name))
        const bases = kept.map(({ base }) => base)
        registered.set(id, bases)
        text.update(start, end, toArguments(bases))
      }
      return { code: text.toString(), map: text.generateMap({ hires: 'boundary' }) }
    },

    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        const { cssCodeSplit } = this.environment.config.build
        const missing = Object.values(bundle).flatMap((chunk) => {
          if (chunk.type === 'asset') return []
          const bases = chunk.moduleIds.flatMap((id) => registered.get(id) ?? [])
          return findMissing(
            bases,
            readCss(bundle, cssCodeSplit ? listCss(bundle, chunk) : undefined)
          )
        })
        const bases = [...registered.values()].flat()
        registered.clear()
        if (missing.length > 0) {
          this.error(
            `the code registers ${missing.join(', ')} as compiled, but no CSS file that loads with it has the rules: an element would have no style.`
          )
        }
        this.emitFile({
          type: 'asset',
          fileName: STYLES_FILE,
          source: JSON.stringify(listStyles(bundle, bases)),
        })
      },
    },

    // A failed build ends here too, where the graph may not have opened.
    async buildEnd() {
      if (unplanned.length > 0) {
        this.info(
          `the browser still works out the class of ${unplanned.length} compiled export(s), whose CSS is in a file: ${unplanned.splice(0).join(', ')}.`
        )
      }
      await graph?.close()
    },
  }
}

/**
 * The plugin that writes the static base classes of the styled components of a binding to CSS in
 * `vite build`: in each environment of the browser, in production. It knows the binding by name only.
 */
export function createCompilePlugin(options: CompilePluginOptions): Plugin {
  return {
    name: options.name,
    apply: 'build',
    // After the other plugins, so that the code is that of the app as it is bundled.
    enforce: 'post',
    applyToEnvironment(environment) {
      const config = environment.getTopLevelConfig()
      if (environment.config.consumer !== 'client' || !config.isProduction) return false
      return createEnvironmentPlugin(options, config)
    },
  }
}
