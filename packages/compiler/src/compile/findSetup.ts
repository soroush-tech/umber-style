import { readFile } from 'node:fs/promises'
import path from 'node:path'
import {
  type DevEnvironment,
  type EnvironmentModuleNode,
  type ESTree,
  isCSSRequest,
  moduleRunnerTransform,
  normalizePath,
  type Plugin,
  type TransformResult,
} from 'vite'
import { readWords } from './environment'
import { readName } from './findComponent'
import { createPackageFilter } from './packageFilter'

/** What the build knows, which the search needs. */
export interface BuildInput {
  /** The entries of the build: paths from the root of Vite, or ids. */
  entries: readonly string[]
  /** Parses the code of an ES module. */
  parse(code: string): ESTree.Program
  /** The installed packages that are searched too, as `GraphOptions` has them. */
  packages?: readonly string[]
}

/** The plugin that keeps the code of each module, and what it kept. */
export interface SourceRecorder {
  readonly plugin: Plugin
  /** The code of each module that was transformed, by id: an ES module, with its imports as written. */
  readonly sources: Map<string, string>
}

/** The entry of the run time, as the setup module gets it. */
export interface RuntimeEntry {
  /** Its file. */
  readonly runtimeId: string
  /** A module that can import it by its name: the setup module, or one that passes `compiled` on to it. */
  readonly runtimeImporter: string
}

/** The setup module, with the run time that it uses. */
export interface FoundSetup extends RuntimeEntry {
  /** The file of the setup module. */
  readonly setupId: string
}

/** The function of the run time entry whose use marks the setup module. */
const MARK = 'compiled'

/** A module that may import it, or pass it on without its name. */
const MAY_IMPORT = /\bcompiled\b|\bexport\s*\*/

/** A script element, with its attributes and its text. */
const SCRIPT = /<script\b((?:"[^"]*"|'[^']*'|[^'">])*)>([^]*?)<\/script>/gi

const MODULE_TYPE = /\stype\s*=\s*["']?module\b/i

const SRC = /\ssrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/i

/** The text of what was thrown. */
export function readMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** A plugin for the config of the graph that `findSetup` searches: it keeps the code and changes nothing. */
export function createSourceRecorder(): SourceRecorder {
  const sources = new Map<string, string>()
  const plugin: Plugin = {
    name: 'umber-style:sources',
    enforce: 'post',
    transform(code, id) {
      sources.set(id, code)
    },
  }
  return { plugin, sources }
}

/** What the module scripts of the page `html` import. */
async function readPageImports(html: string, id: string): Promise<string[]> {
  const imports: string[] = []
  for (const [, attributes, text] of html.replaceAll(/<!--[^]*?-->/g, '').matchAll(SCRIPT)) {
    if (!MODULE_TYPE.test(attributes)) continue
    const src = SRC.exec(attributes)
    if (src) {
      imports.push(src[1] ?? src[2] ?? src[3])
      continue
    }
    // Vite's own list of what a module imports; it has both for every module.
    const script = await moduleRunnerTransform(text, null, id, text)
    const { deps, dynamicDeps } = script as Required<TransformResult>
    imports.push(...deps, ...dynamicDeps)
  }
  return imports
}

/** The modules that the statements of `body` import or export from, as written. */
function readSpecifiers(body: ESTree.Program['body']): Set<string> {
  const specifiers = body.flatMap((statement) =>
    'source' in statement && statement.source ? [statement.source.value] : []
  )
  return new Set(specifiers)
}

/** The names that the imports from the modules `from` give: to the export `name`, and to a whole module. */
function readImported(
  body: ESTree.Program['body'],
  from: ReadonlySet<string>,
  name: string
): { locals: Set<string>; namespaces: Set<string> } {
  const locals = new Set<string>()
  const namespaces = new Set<string>()
  const specifiers = body.flatMap((statement) =>
    statement.type === 'ImportDeclaration' && from.has(statement.source.value)
      ? statement.specifiers
      : []
  )
  for (const specifier of specifiers) {
    const { type, local } = specifier
    if (type === 'ImportNamespaceSpecifier') {
      namespaces.add(local.name)
      continue
    }
    const imported = type === 'ImportSpecifier' ? readName(specifier.imported) : 'default'
    if (imported === name) locals.add(local.name)
  }
  return { locals, namespaces }
}

/**
 * What a module does with the export `name` of the modules `from`: whether it uses it, and the names under
 * which it exports it again.
 */
function readUse(
  code: string,
  body: ESTree.Program['body'],
  from: ReadonlySet<string>,
  name: string
): { isUsed: boolean; exported: string[] } {
  const { locals, namespaces } = readImported(body, from, name)
  const words = new Set<string>()
  const exported = body.flatMap((statement) => {
    if (statement.type === 'ImportDeclaration') return []
    if (statement.type === 'ExportAllDeclaration') {
      return from.has(statement.source.value) && !statement.exported ? [name] : []
    }
    if (statement.type !== 'ExportNamedDeclaration' || statement.declaration) {
      for (const word of readWords(code.slice(statement.start, statement.end))) words.add(word)
      return []
    }
    const { source, specifiers } = statement
    const given = source && !from.has(source.value) ? [] : [name]
    const passed = source ? new Set(given) : locals
    return specifiers
      .filter(({ local }) => passed.has(readName(local)))
      .map((specifier) => readName(specifier.exported))
  })
  const isUsed =
    [...locals].some((local) => words.has(local)) ||
    (words.has(name) && [...namespaces].some((local) => words.has(local)))
  return { isUsed, exported }
}

/**
 * Transforms every module that the entries `entries` of the build import, static or dynamic, so that the
 * graph and the sources hold them. Gives what could not be followed, each with why.
 */
async function followEntries(
  environment: DevEnvironment,
  { entries, packages }: BuildInput,
  showFile: (id: string) => string
): Promise<string[]> {
  const { moduleGraph, pluginContainer } = environment
  const visited = new Set<string>()
  const problems: string[] = []
  const isListed = createPackageFilter(packages)
  const isFollowed = (id: string): boolean =>
    !isCSSRequest(id) && (!id.includes('/node_modules/') || isListed(id))

  const visit = async (module: EnvironmentModuleNode): Promise<void> => {
    const id = module.id as string
    if (visited.has(id) || !isFollowed(id)) return
    visited.add(id)
    try {
      await environment.transformRequest(module.url)
    } catch (error) {
      // The build says it too, when the module is really broken.
      problems.push(`${showFile(id)} (${readMessage(error)})`)
    }
    await Promise.all([...module.importedModules].map(visit))
  }
  /** Follows `specifier`, written in the page `page`, or an entry with none. */
  const follow = async (specifier: string, page?: string): Promise<void> => {
    const found = await pluginContainer.resolveId(specifier, page)
    if (!found) problems.push(`${specifier} (not found)`)
    else if (found.external) return
    else if (found.id.endsWith('.html')) {
      const imports = await readPageImports(await readFile(found.id, 'utf8'), found.id)
      await Promise.all(imports.map((imported) => follow(imported, found.id)))
    } else await visit(await moduleGraph.ensureEntryFromUrl(found.id))
  }
  await Promise.all(entries.map((entry) => follow(entry)))
  return problems
}

/** The modules of the graph that use `compiled` of the entry `runtime`, by id, each with how it gets it. */
async function findUsers(
  { moduleGraph, pluginContainer }: DevEnvironment,
  sources: ReadonlyMap<string, string>,
  runtime: string,
  parse: BuildInput['parse']
): Promise<Map<string, RuntimeEntry>> {
  /** The exports that are `compiled`: that of the run time, and those of the modules that pass it on. */
  const givers = new Map<string, { id: string; name: string; entry: RuntimeEntry }>()
  const addGiver = (id: string, name: string, entry: RuntimeEntry) =>
    givers.set(`${name} ${id}`, { id, name, entry })
  for (const [id, code] of sources) {
    if (!MAY_IMPORT.test(code)) continue
    const found = await pluginContainer.resolveId(runtime, id)
    if (found) addGiver(found.id, MARK, { runtimeId: found.id, runtimeImporter: id })
  }
  /** The names under which the module `id` with the statements `body` imports the module `giver`. */
  const readNamesOf = async (giver: string, id: string, body: ESTree.Program['body']) => {
    const from = new Set<string>()
    for (const specifier of readSpecifiers(body)) {
      const found = await pluginContainer.resolveId(specifier, id)
      if (found?.id === giver) from.add(specifier)
    }
    return from
  }
  const users = new Map<string, RuntimeEntry>()
  // A map also gives what is added to it while it is read.
  for (const { id: giver, name, entry } of givers.values()) {
    for (const importer of moduleGraph.getModuleById(giver)?.importers ?? []) {
      const id = importer.id as string
      const code = sources.get(id) as string
      const { body } = parse(code)
      const { isUsed, exported } = readUse(code, body, await readNamesOf(giver, id, body), name)
      // The build runs one module of the app; a package only passes the function on.
      if (isUsed && !id.includes('/node_modules/')) users.set(id, entry)
      for (const own of exported) addGiver(id, own, entry)
    }
  }
  return users
}

/**
 * The one module of the app that uses `compiled` of the entry `runtime`, found from the entries of
 * the build through static and dynamic imports. No module is run. Of the packages in `node_modules`, only
 * those of `packages` are searched, for how they pass `compiled` on. Throws when there is none, or more than one.
 */
export async function findSetup(
  environment: DevEnvironment,
  sources: ReadonlyMap<string, string>,
  runtime: string,
  input: BuildInput
): Promise<FoundSetup> {
  const showFile = (id: string): string => normalizePath(path.relative(environment.config.root, id))
  const problems = await followEntries(environment, input, showFile)
  const users = await findUsers(environment, sources, runtime, input.parse)

  const [setup, ...others] = users
  if (setup === undefined) {
    const unread = problems.length > 0 ? ` It could not read ${problems.join(', ')}.` : ''
    throw new Error(
      `no module that the entries of the build import uses compiled() of "${runtime}": add it to the plugins of configure, as in configure({ plugins: [compiled()] }), and import that module from the entry. When compiled comes from an installed package, name that package in the option packages.${unread}`
    )
  }
  if (others.length > 0) {
    const files = [...users.keys()].map(showFile).sort((a, b) => a.localeCompare(b))
    throw new Error(
      `more than one module uses compiled() of "${runtime}": ${files.join(', ')}. Call configure in one of them, and import that one where it is needed.`
    )
  }
  const [setupId, entry] = setup
  return { setupId, ...entry }
}
