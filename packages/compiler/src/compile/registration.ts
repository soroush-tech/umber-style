import type { CompiledModule } from '../runtime'
import type { CompiledBase } from './extractBase'

/** An export of a module that has a static base, with the id of its CSS file. */
export interface CompiledExport {
  readonly name: string
  readonly cssId: string
  readonly base: CompiledBase
}

/** The name that `withPlan` of the run time has in a module of the app. */
export const WITH_PLAN = '__umberPlan'

/** The text that stands for the arguments of a registration until the chunk is rendered. */
const PLACEHOLDER = /(["'`])__umber_compiled_(\d+)__\1/g

/**
 * The code added at the end of a module with `exports`, the module number `index`: it imports the CSS file
 * of each export and registers what `fillRegistrations` finds rendered.
 */
export function createRegistration(
  exports: readonly CompiledExport[],
  runtimeId: string,
  index: number
): string {
  const imports = exports.map(({ cssId }) => `import ${JSON.stringify(cssId)};`)
  return [
    '',
    ...imports,
    `import { registerCompiled as __umberRegister, withPlan as ${WITH_PLAN} } from ${JSON.stringify(runtimeId)};`,
    `__umberRegister("__umber_compiled_${index}__");`,
    '',
  ].join('\n')
}

/** A registration in the code of a chunk: where its placeholder is, and the number of its module. */
export interface FoundRegistration {
  readonly start: number
  readonly end: number
  readonly index: number
}

/** The registrations in `code`, the code of a chunk. */
export function findRegistrations(code: string): FoundRegistration[] {
  return [...code.matchAll(PLACEHOLDER)].map((match) => ({
    start: match.index,
    end: match.index + match[0].length,
    index: Number(match[2]),
  }))
}

/** The classes, the animations and the variables of `bases`, each once. */
export function joinBases(bases: readonly CompiledBase[]): CompiledModule {
  const list = (key: keyof CompiledModule) => [...new Set(bases.flatMap((base) => base[key]))]
  return { classes: list('classes'), keyframes: list('keyframes'), variables: list('variables') }
}

/** The arguments of `registerCompiled` for `bases`. */
export function toArguments(bases: readonly CompiledBase[]): string {
  const { classes, keyframes, variables } = joinBases(bases)
  return [classes, keyframes, variables].map((list) => JSON.stringify(list)).join(',')
}

/** The classes and the animations of `bases` that `css`, the text of the CSS files, has no rule for. */
export function findMissing(bases: readonly CompiledBase[], css: string): string[] {
  const written = new Set(css.match(/(?:\.|@keyframes )[^\s.,:;{}()[\]>+~]+/g))
  const wanted = bases.flatMap(({ classes, keyframes }) => [
    ...classes.map((name) => `.${name}`),
    ...keyframes.map((name) => `@keyframes ${name}`),
  ])
  return [...new Set(wanted)].filter((name) => !written.has(name))
}
