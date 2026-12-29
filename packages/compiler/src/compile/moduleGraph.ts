import path from 'node:path'
import type { Engine } from '@umber-style/core'
import {
  createRunnableDevEnvironment,
  type EnvironmentModuleNode,
  isCSSRequest,
  mergeConfig,
  normalizePath,
  type ResolvedConfig,
  resolveConfig,
  type Rolldown,
} from 'vite'
import type { EvaluatedModuleNode } from 'vite/module-runner'
import { findEnvironmentRead, isStyleValue } from './environment'
import { type BuildInput, createSourceRecorder, findSetup, readMessage } from './findSetup'

/** What the module graph needs to know of the app and of the binding it uses. */
export interface GraphOptions {
  /** The package of the binding, whose `getEngine()` is the engine of the default style. */
  binding: string
  /** The other entries that an app may import `styled` of the binding from. */
  umbrellas: readonly string[]
  /** The entry that `compiled` and `registerCompiled` are in. */
  runtime: string
  /**
   * The installed packages that `compiled` or `configure` of the app come through: names, or patterns such as
   * `@scope/*`. They run in the graph, with the engine of the app. Their components are not compiled.
   */
  packages?: readonly string[]
}

/** The modules of the app, run in Node. */
export interface ModuleGraph {
  /** The engine of the default style, as the setup module configured it. */
  readonly engine: Engine<object>
  /** The module that configures the default style. */
  readonly setupId: string
  /** A module of the app that can import the entry of the run time by its name. */
  readonly runtimeImporter: string
  /** The file of the entry of the run time. */
  readonly runtimeId: string
  /** Whether the module `id` can import the entry of the run time by its name. */
  canImportRuntime(id: string): Promise<boolean>
  /** The modules of the app that its entries lead to, those of packages and CSS files left out. */
  listModules(): string[]
  /** What the module `id` of `listModules` imports: at once, and with `import()` alone. */
  listImports(id: string): { direct: string[]; lazy: string[] }
  /** Runs the module `id`, once for the graph, and gives its exports. */
  run(id: string): Promise<Record<string, unknown>>
  /**
   * What the modules of the app that the module `id` imports, and those that they import, read of where or
   * when they run, or of a CSS file (`isStyleValue`), with the name of the module; undefined when nothing.
   * Packages are not read, nor what `id` itself imports of a CSS file.
   */
  findImportedRead(id: string): string | undefined
  close(): Promise<void>
}

/** Where the copies of the engine in a program keep the state they share (`docs/how-it-works.md`). */
const REGISTRY_KEY = Symbol.for('umber-style.registry')

let lastRun: Promise<unknown> = Promise.resolve()

/**
 * `run` with no registry of the engine on `globalThis`: a copy of the engine that loads in it makes its
 * own and keeps it, so the app that a build runs is not the app that the same process renders afterwards,
 * and the next build starts anew. One at a time, as they share the place.
 */
function runIsolated<T>(run: () => Promise<T>): Promise<T> {
  const result = lastRun.then(async () => {
    const holder = globalThis as unknown as Record<symbol, unknown>
    const registry = holder[REGISTRY_KEY]
    holder[REGISTRY_KEY] = undefined
    try {
      return await run()
    } finally {
      holder[REGISTRY_KEY] = registry
    }
  })
  lastRun = result.catch(() => undefined)
  return result
}

/** Whether `id` is a file of the app that holds code: not one of a package, a style, or what a plugin makes. */
function isAppModule(id: string): boolean {
  return !/(?:^\0)|\?|\/node_modules\//.test(id) && !isCSSRequest(id) && /\.[cm]?[jt]sx?$/.test(id)
}

/** The plugins that the cache of `engine` was made with, read from the stamp of its options. */
function readPluginNames({ cache }: Engine<object>): readonly string[] {
  const [, names = ''] = /;g=([^;]*)/.exec(cache.fingerprint) ?? []
  return decodeURIComponent(names).split(',')
}

/**
 * Opens the module graph of the app of `config`, finds its setup module from the entries of `input` and runs
 * it: Vite's module runner, with the config of the user as the development server has it, where a plugin with
 * `apply: 'build'` is left out. Throws when the setup module is not found or fails, and when the style it
 * configures cannot be compiled.
 */
export async function openModuleGraph(
  config: ResolvedConfig,
  { binding, runtime, packages = [] }: GraphOptions,
  input: BuildInput
): Promise<ModuleGraph> {
  const { plugin, sources } = createSourceRecorder()
  const resolved = await resolveConfig(
    mergeConfig(config.inlineConfig, {
      plugins: [plugin],
      // Vite starts most plugins for the client alone, and its own for CSS fails on a CSS file when not started.
      server: { perEnvironmentStartEndDuringDev: true },
      // The engine runs in the graph too: loaded by Node it would be one for the whole process.
      environments: {
        ssr: { resolve: { noExternal: [/^@umber-style\//, 'umber-style', ...packages] } },
      },
    }),
    'serve',
    config.mode,
    'production'
  )
  const environment = createRunnableDevEnvironment('ssr', resolved, {
    hot: false,
    runnerOptions: { hmr: { logger: false } },
  })
  try {
    await environment.init()
    const { pluginContainer, runner } = environment
    const { setupId, runtimeId, runtimeImporter } = await findSetup(environment, sources, runtime, {
      ...input,
      packages,
    })
    const appModules = new Set([...sources.keys()].filter(isAppModule))
    sources.clear()
    const setup = `the setup module "${normalizePath(path.relative(config.root, setupId))}"`
    /** The modules that are run for `id`, without those of `known`. */
    const listModules = (id: string, known = new Set<string>()): Set<string> => {
      const ids = new Set([id])
      for (const next of ids) {
        const { imports } = runner.evaluatedModules.getModuleById(next) as EvaluatedModuleNode
        for (const imported of imports) if (!known.has(imported)) ids.add(imported)
      }
      return ids
    }
    let family = new Set<string>()
    const engine = await runIsolated(async () => {
      await runner.import(setupId).catch((error: unknown) => {
        throw new Error(
          `${setup} cannot run in Node: ${readMessage(error)}. If the file also has code that needs a browser, such as the code that mounts the app, move configure({ plugins: [compiled()] }) to a file of its own and import that file first.`
        )
      })
      // Found from the runtime entry, which depends on the binding: an app may have it only through the umbrella.
      const { id: bindingId } = (await pluginContainer.resolveId(
        binding,
        runtimeId
      )) as Rolldown.PartialResolvedId
      const { getEngine } = await runner.import<{ getEngine(): Engine<object> }>(bindingId)
      family = new Set([...listModules(runtimeId), ...listModules(bindingId)])
      return getEngine()
    })
    if (!readPluginNames(engine).includes('compiled')) {
      throw new Error(
        `${setup} uses compiled(), but importing it does not configure the default style with it. When configure is in a function, as in export function setup() { configure(...) }, call that function at the end of the same file: setup(). Otherwise call configure({ plugins: [compiled()] }) at the top level, with no engine or cache of its own. When configure comes from an installed package, name that package in the option packages.`
      )
    }
    if (!engine.cache.hasLayers) {
      throw new Error(
        `${setup} configures hasLayers: false, which is not supported: a compiled class needs its cascade layer.`
      )
    }
    return {
      engine,
      setupId,
      runtimeImporter,
      runtimeId,
      canImportRuntime: async (id) => (await pluginContainer.resolveId(runtime, id)) !== null,
      listModules: () => [...appModules],
      listImports(id) {
        const { importedModules, transformResult } = environment.moduleGraph.getModuleById(
          id
        ) as EnvironmentModuleNode
        // A module that could not be transformed has no result, and imports nothing that is known.
        const urls = new Set(transformResult?.deps)
        const isDirect = ({ url }: EnvironmentModuleNode) => urls.has(url)
        const imported = [...importedModules].filter((node) => appModules.has(node.id as string))
        const readIds = (nodes: EnvironmentModuleNode[]) => nodes.map((node) => node.id as string)
        return {
          direct: readIds(imported.filter(isDirect)),
          lazy: readIds(imported.filter((node) => !isDirect(node))),
        }
      },
      run: (id) => runner.import(id),
      findImportedRead(id) {
        for (const imported of listModules(id, family)) {
          if (imported === id || imported.includes('/node_modules/') || isCSSRequest(imported))
            continue
          const file = normalizePath(path.relative(config.root, imported))
          const code = environment.moduleGraph.getModuleById(imported)?.transformResult?.code
          // Only a module of Node has no code here; a browser has another thing in its place, or nothing.
          if (code === undefined) return `the Node module ${imported}`
          const read = findEnvironmentRead(code)
          if (read) return `${read} in ${file}`
          const { imports } = runner.evaluatedModules.getModuleById(imported) as EvaluatedModuleNode
          if ([...imports].some(isStyleValue)) return `a CSS file that ${file} imports`
        }
        return undefined
      },
      close: () => environment.close(),
    }
  } catch (error) {
    await environment.close()
    throw error
  }
}
