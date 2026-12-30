import path from 'node:path'
import { isStyledTag } from '@umber-style/core/internal'
import type { MagicString } from 'magic-string'
import { type ESTree, normalizePath } from 'vite'
import { findEnvironmentRead, findStyleValue, readDependencies } from './environment'
import { type CompiledBase, createBaseExtractor } from './extractBase'
import { findComponent } from './findComponent'
import { readMessage } from './findSetup'
import type { ModuleGraph } from './moduleGraph'
import { type BindingPackage, STYLED_ENTRIES } from './packageNames'
import { WITH_PLAN } from './registration'

/** A call of `styled`, in any of its forms. */
export const STYLED_CALL = /\bstyled\s*[.(`<]/

/** An export of a module that has a static base. */
export interface FoundBase {
  readonly name: string
  readonly base: CompiledBase
}

/** What finds the compiled exports of the modules of an app, and writes their plans. */
export interface ModuleTransformer {
  /** The compiled exports of the module `id`; `report` is told of what stays at run time, and why. */
  findBases(id: string, report: (message: string) => void): Promise<FoundBase[]>
  /** Puts the plan of each of `exports` around what makes its component in `text`, the module `id` with the code `code`. Gives the exports that have none, each with why. */
  writePlans(
    text: MagicString,
    code: string,
    id: string,
    program: ESTree.Program,
    exports: readonly FoundBase[]
  ): string[]
}

/** The transformer of the app in `root`, whose modules `graph` runs; `binding` is the package that `styled` comes from. */
export function createModuleTransformer(
  graph: ModuleGraph,
  root: string,
  binding: BindingPackage
): ModuleTransformer {
  const extractBase = createBaseExtractor(graph.engine)
  const showFile = (id: string): string => normalizePath(path.relative(root, id))
  return {
    async findBases(id, report) {
      const file = showFile(id)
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
          return base === undefined ? [] : [{ name, base }]
        } catch (error) {
          report(`${name} of ${file} stays at run time: ${readMessage(error)}.`)
          return []
        }
      })
    },
    writePlans(text, code, id, program, exports) {
      const unplanned: string[] = []
      const importedRead = graph.findImportedRead(id)
      // One component may have two names.
      const written = new Set<number>()
      for (const { name, base } of exports) {
        const { plan } = base
        const found = findComponent(program, name, STYLED_ENTRIES[binding])
        const used = found ? readDependencies(code, program, found.local) : ''
        const read = importedRead ?? findEnvironmentRead(used) ?? findStyleValue(used, program)
        if (typeof plan === 'string' || found === undefined || read !== undefined) {
          const problem = typeof plan === 'string' ? plan : 'it is not a const of its module'
          const reason = read ? `it depends on ${read}` : problem
          unplanned.push(`${name} of ${showFile(id)} (${reason})`)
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
      return unplanned
    },
  }
}

/** The line that names the exports `unplanned`, whose class the browser still works out. */
export function describeUnplanned(unplanned: readonly string[]): string {
  return `the browser still works out the class of ${unplanned.length} compiled export(s), whose CSS is in a file: ${unplanned.join(', ')}.`
}
