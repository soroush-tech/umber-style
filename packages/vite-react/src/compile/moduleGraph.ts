import path from 'node:path'
import type { Engine } from '@umber-style/core'
import {
  createRunnableDevEnvironment,
  mergeConfig,
  normalizePath,
  type ResolvedConfig,
  resolveConfig,
} from 'vite'
import { findEnvironmentRead } from './environment'

/** What the module graph needs to know of the app and of the binding it uses. */
export interface GraphOptions {
  /** The package of the binding, whose `getEngine()` is the engine of the default style. */
  binding: string
  /** The other entries that an app may import `styled` of the binding from. */
  umbrellas: readonly string[]
  /** The entry that `compiled` and `registerCompiled` are in. */
  runtime: string
  /** The module of the app that calls `configure`, relative to the root of Vite. */
  setup: string
}

/** The modules of the app, run in Node. */
export interface ModuleGraph {
  /** The engine of the default style, as the setup module configured it. */
  readonly engine: Engine<object>
  /** The file of the setup module. */
  readonly setupId: string
  /** Runs the module `id`, once for the graph, and gives its exports. */
  run(id: string): Promise<Record<string, unknown>>
  /**
   * What the modules of the app that the module `id` imports, and those that they import, read of where or
   * when they run, with the name of the module; undefined when nothing. Packages are not read.
   */
  findImportedRead(id: string): string | undefined
  close(): Promise<void>
}

/** The text of what was thrown. */
export function readMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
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

/** The plugins that the cache of `engine` was made with, read from the stamp of its options. */
function readPluginNames({ cache }: Engine<object>): readonly string[] {
  const [, names = ''] = /;g=([^;]*)/.exec(cache.fingerprint) ?? []
  return decodeURIComponent(names).split(',')
}

/**
 * Opens the module graph of the app of `config` and runs its setup module: Vite's module runner, with the
 * config of the user as the development server has it, where a plugin with `apply: 'build'` is left out.
 * Throws when the setup module is missing or fails, and when the style it configures cannot be compiled.
 */
export async function openModuleGraph(
  config: ResolvedConfig,
  { binding, runtime, setup }: GraphOptions
): Promise<ModuleGraph> {
  const resolved = await resolveConfig(
    mergeConfig(config.inlineConfig, {
      // The engine runs in the graph too: loaded by Node it would be one for the whole process.
      environments: { ssr: { resolve: { noExternal: [/^@umber-style\//, 'umber-style'] } } },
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
    const find = async (id: string, name: string, importer?: string): Promise<string> => {
      const found = await pluginContainer.resolveId(id, importer)
      if (!found) throw new Error(`${name} was not found from ${importer ?? config.root}.`)
      return found.id
    }
    const setupPath = normalizePath(path.resolve(config.root, setup))
    const setupId = await find(setupPath, `the setup module "${setup}"`)
    /** The modules that are run for `id`, without those of `known`. */
    const listModules = (id: string, known = new Set<string>()): Set<string> => {
      const ids = new Set([id])
      for (const next of ids) {
        const found = runner.evaluatedModules.getModuleById(next)?.imports ?? []
        for (const imported of found) if (!known.has(imported)) ids.add(imported)
      }
      return ids
    }
    let family = new Set<string>()
    const engine = await runIsolated(async () => {
      await runner.import(setupId).catch((error: unknown) => {
        throw new Error(`the setup module "${setup}" cannot run in Node: ${readMessage(error)}`)
      })
      // Found from the runtime entry, which depends on the binding: an app may have it only through the umbrella.
      const entry = await find(runtime, runtime, setupId)
      const bindingId = await find(binding, binding, entry)
      const { getEngine } = await runner.import<{ getEngine(): Engine<object> }>(bindingId)
      family = new Set([...listModules(entry), ...listModules(bindingId)])
      return getEngine()
    })
    if (!readPluginNames(engine).includes('compiled')) {
      throw new Error(
        `the setup module "${setup}" must call configure({ plugins: [compiled()] }) when it is imported, with compiled from "${runtime}" and with no engine or cache of its own.`
      )
    }
    if (!engine.cache.hasLayers) {
      throw new Error(
        `the setup module "${setup}" configures hasLayers: false, which is not supported: a compiled class needs its cascade layer.`
      )
    }
    return {
      engine,
      setupId,
      run: (id) => runner.import(id),
      findImportedRead(id) {
        for (const imported of listModules(id, family)) {
          if (imported === id || imported.includes('/node_modules/')) continue
          const code = environment.moduleGraph.getModuleById(imported)?.transformResult?.code
          // Only a module of Node has no code here; a browser has another thing in its place, or nothing.
          if (code === undefined) return `the Node module ${imported}`
          const read = findEnvironmentRead(code)
          if (read) return `${read} in ${normalizePath(path.relative(config.root, imported))}`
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
