import {
  type AlphaColor,
  createStandIn,
  DEFAULT_SCOPING,
  isAlphaColor,
  isMarkedValue,
  readComposedKey,
  type CachePlugin,
  readStandIn,
  type WebProperties,
  compileStyleRules,
  mergeStyles,
  readPluginConditions,
  type CompileContext,
  type StyleObject,
} from '../style'
import { hashString } from '../text'
import { readSharedState } from '../state'
import type { TemplateValue } from './styleTypes'
import { isTemplateStrings, parseKeyframesTemplate } from './templateStyle'

/** One step of an animation: properties and custom properties, written as in a style. It holds no nested style; a value for plugins (`markValue`) is taken as in a style. */
export type KeyframesStep = WebProperties & {
  [key: `--${string}`]: string | number | AlphaColor | null | undefined | false
}

/** The steps of an animation, by offset: `from`, `to`, a percentage (`'50%'`), or a comma list of them (`'0%, 100%'`). */
export type KeyframesSteps = Record<string, KeyframesStep>

/** How a block of an animation composes with the value below it: the values of `animation-composition`. */
export type KeyframesComposition = 'replace' | 'add' | 'accumulate'

/**
 * One block of an animation in the array form. `offset` is a number from 0 to 1 (a string such as `'50%'`
 * is for the object form). `easing` is written as `animation-timing-function` in the block, `composition`
 * as `animation-composition`; the rest is a step as the object form takes it.
 */
export type KeyframesBlock = Omit<KeyframesStep, 'offset'> & {
  offset: number
  easing?: string
  composition?: KeyframesComposition
}

/** The blocks of an animation, in the order given: blocks of one offset stay apart, as written. */
export type KeyframesBlocks = readonly KeyframesBlock[]

/** What a function of the theme returns for `keyframes`: the steps of the object form, or the blocks of the array form. */
export type KeyframesContent = KeyframesSteps | KeyframesBlocks

/** What `keyframes` is given: the steps or the blocks, or a function of the theme that returns them. */
export type KeyframesInput<T> = KeyframesContent | ((theme: T) => KeyframesContent)

/** How `keyframes` names an animation. */
export interface KeyframesOptions {
  /** The first part of the name, for a readable name in the developer tools. Default `keyframes`. */
  label?: string
}

const DEFAULT_LABEL = 'keyframes'
const LABEL_PATTERN = /^[A-Za-z_][\w-]*$/
const OFFSET_PATTERN = /^(?:\d+(?:\.\d+)?|\.\d+)%$/
const ANIMATION = 'animation'
const NAME_SUFFIX = '-name:'
const COMPOSITIONS: ReadonlySet<unknown> = new Set<KeyframesComposition>([
  'replace',
  'add',
  'accumulate',
])
const NONE: readonly string[] = []

// The steps of every name that `keyframes` returned. A name is a hash of the steps, so it is the same in
// every engine and is kept for the process: an engine made later knows the names made before it, and so
// does the engine of another copy of the core, which reads the same registry.
const registry = readSharedState('core.keyframes@1', () => new Map<string, KeyframesInput<never>>())

// What writes the marked values in the steps of a name where no plugin reads them (`MarkedValue.handler`), for
// the names whose steps hold one.
const handlersByName = readSharedState(
  'core.keyframesHandlers@1',
  () => new Map<string, readonly CachePlugin[]>()
)
const NO_HANDLERS: readonly CachePlugin[] = []

/** Whether a step takes `value`: a marked value that is written from its own text, and not one that composes with other styles or runs code in the browser. */
function isStepMark(value: unknown): boolean {
  if (!isMarkedValue(value)) return false
  return readComposedKey(value) === undefined && !value.handler?.hasBrowserEffect
}

/** The value of `key` in a step, with a stand-in (alone or in a list) turned into its path; a nested style is a `TypeError`. */
function readStepValue(offset: string, key: string, value: unknown): unknown {
  if (Array.isArray(value)) return value.map((item) => readStandIn(item))
  const read = readStandIn(value)
  if (typeof read !== 'object' || read === null || isAlphaColor(read) || isStepMark(read))
    return read
  throw new TypeError(
    `keyframes(): the step "${offset}" holds "${key}", a nested style (a selector or an at-rule). A step is flat: it holds declarations only.`
  )
}

/** The offset of one part of a step key, from 0 to 100; a `TypeError` for anything else. */
function readOffset(part: string, key: string): number {
  if (part === 'from') return 0
  if (part === 'to') return 100
  const offset = OFFSET_PATTERN.test(part) ? Number.parseFloat(part) : Number.NaN
  if (Number.isNaN(offset) || offset > 100) {
    throw new TypeError(
      `keyframes(): "${key}" is not a step: use from, to, a percentage from 0% to 100%, or a comma list of them.`
    )
  }
  return offset
}

/** `step` as a flat style, each value read (a stand-in turned into its path); `key` names the step in an error. */
function flattenStep(key: string, step: Record<string, unknown>): StyleObject {
  const flat: StyleObject = {}
  for (const [name, value] of Object.entries(step)) {
    flat[name] = readStepValue(key, name, value) as StyleObject[string]
  }
  return flat
}

/** The steps by offset, sorted: comma lists expanded, `from` and `to` as 0% and 100%, steps of one offset merged with the later one winning. */
function normalizeSteps(steps: KeyframesSteps): [number, StyleObject][] {
  if (typeof steps !== 'object' || steps === null) {
    throw new TypeError('keyframes(): the steps must be an object, or a function that returns one.')
  }
  const merged = new Map<number, StyleObject>()
  for (const [key, step] of Object.entries(steps)) {
    if (typeof step !== 'object' || step === null) {
      throw new TypeError(`keyframes(): the step "${key}" must be an object of declarations.`)
    }
    const flat = flattenStep(key, step)
    for (const part of key.split(',')) {
      const offset = readOffset(part.trim(), key)
      const earlier = merged.get(offset)
      merged.set(offset, earlier ? mergeStyles([earlier, flat]) : flat)
    }
  }
  return [...merged].sort(([first], [second]) => first - second)
}

/** One block as its offset in percent and its flat step: `easing` and `composition` written as their properties. */
function normalizeBlock(block: KeyframesBlock, index: number): [number, StyleObject] {
  if (typeof block !== 'object' || block === null) {
    throw new TypeError(`keyframes(): the block ${index} must be an object with an offset.`)
  }
  const { offset, easing, composition, ...step } = block
  if (typeof offset !== 'number' || !(offset >= 0 && offset <= 1)) {
    throw new TypeError(
      `keyframes(): the block ${index} has the offset ${String(offset)}: an offset is a number from 0 to 1.`
    )
  }
  if (easing !== undefined && typeof easing !== 'string') {
    throw new TypeError(`keyframes(): the easing of the block ${index} must be a string.`)
  }
  if (composition !== undefined && !COMPOSITIONS.has(composition)) {
    throw new TypeError(
      `keyframes(): the composition of the block ${index} must be replace, add or accumulate.`
    )
  }
  const flat = flattenStep(String(offset), step)
  if (easing !== undefined) flat.animationTimingFunction = easing
  if (composition !== undefined) flat.animationComposition = composition
  return [Number.parseFloat((offset * 100).toPrecision(12)), flat]
}

/** The blocks by offset in percent, sorted by offset and, for one offset, in the order given: none is merged. */
function normalizeBlocks(blocks: KeyframesBlocks): [number, StyleObject][] {
  return blocks
    .map((block, index) => normalizeBlock(block, index))
    .sort(([first], [second]) => first - second)
}

/** The body of a `@keyframes` rule: each block or step that declares something, sorted, written as the rule of a class, as `context` says (its scoping is never read: a step holds no condition). */
function compileSteps(steps: KeyframesContent, context: CompileContext): string {
  const normalized = Array.isArray(steps)
    ? normalizeBlocks(steps as KeyframesBlocks)
    : normalizeSteps(steps as KeyframesSteps)
  return normalized
    .flatMap(([offset, step]) => compileStyleRules(`${offset}%`, step, context))
    .join('')
}

/** The handlers of the marked values in `steps`, each once, and the marked values as text, which is empty when there are none. */
function readMarks(steps: KeyframesContent): { handlers: readonly CachePlugin[]; text: string } {
  const handlers = new Set<CachePlugin>()
  let text = ''
  for (const [step, style] of Object.entries(steps)) {
    for (const [key, given] of Object.entries(style)) {
      for (const value of [given].flat()) {
        if (!isMarkedValue(value)) continue
        if (value.handler !== undefined) handlers.add(value.handler)
        const values = Object.entries(value.values).map(([variant, each]) => `${variant}=${each}`)
        text += `;${step}/${key}:${value.mark}(${values.join()})`
      }
    }
  }
  return { handlers: [...handlers], text }
}

/** How the name of an animation is made from its steps: the defaults, the same for every engine. */
const NAMING_CONTEXT: CompileContext = {
  hasColorFallbacks: true,
  hasValueRepair: false,
  scoping: DEFAULT_SCOPING,
}

/**
 * Registers an animation and returns its name, `<label>-<hash>`, at once: nothing is written until a
 * class that names it in `animation` or `animation-name` is inserted. The hash is made from the steps
 * alone, so it does not depend on the theme, the prefix or the token options; a function of the theme is
 * called for it with a stand-in theme whose every token is its own path as text. Equal steps give the same
 * name; a marked value is part of it by its mark and all its values, since one that is written as its plain value
 * is (`keep(0)`) is read otherwise by a plugin. An array is the blocks form (`KeyframesBlock`): blocks of one offset are written as blocks of their
 * own, in the order given, and not merged. As a tag, the template is read as steps (`parseKeyframesTemplate`), and gives the name of the
 * equal object. Throws a `TypeError` for a step that is not one, a nested style in a step, or a label
 * that is not an identifier.
 */
// A function first, the template, then the steps, last: see the forms of `styled` in a binding.
export function keyframes<T = never>(
  steps: (theme: T) => KeyframesContent,
  options?: KeyframesOptions
): string
export function keyframes<T = never>(
  template: TemplateStringsArray,
  ...values: TemplateValue<unknown, T>[]
): string
export function keyframes<T = never>(steps: KeyframesInput<T>, options?: KeyframesOptions): string
export function keyframes<T = never>(
  first: KeyframesInput<T> | TemplateStringsArray,
  ...rest: unknown[]
): string {
  if (isTemplateStrings(first)) return keyframes(parseKeyframesTemplate<T>(first, rest))
  const steps = first as KeyframesInput<T>
  const { label = DEFAULT_LABEL } = (rest[0] ?? {}) as KeyframesOptions
  if (!LABEL_PATTERN.test(label)) {
    throw new TypeError(
      `keyframes(): the label "${label}" is not an identifier: use letters, digits, '-' and '_', not starting with a digit or '-'.`
    )
  }
  const isThemed = typeof steps === 'function'
  const resolved = isThemed ? steps(createStandIn('') as T) : steps
  const compiled = compileSteps(resolved, NAMING_CONTEXT)
  const marks = readMarks(resolved)
  const name = `${label}-${hashString((isThemed ? 'theme:' : '') + compiled + marks.text)}`
  if (!registry.has(name)) {
    registry.set(name, steps as KeyframesInput<never>)
    if (marks.handlers.length > 0) handlersByName.set(name, marks.handlers)
  }
  return name
}

/** Whether `name` is a name that `keyframes` returned. */
export function isKeyframesName(name: string): boolean {
  return registry.has(name)
}

/**
 * The steps registered under `name`, as `keyframes` was given them (an object, or a function of the
 * theme); undefined for a name that `keyframes` did not return. For a platform that runs an animation
 * from its steps instead of writing a rule.
 */
export function readKeyframesSteps(name: string): KeyframesInput<unknown> | undefined {
  return registry.get(name) as KeyframesInput<unknown> | undefined
}

/**
 * The handlers of the marked values in the steps of each animation that `value` names (one name, or the
 * value of an `animation`), each once; an empty list, always the same, when the steps hold none.
 */
export function readKeyframesHandlers(value: string): readonly CachePlugin[] {
  if (handlersByName.size === 0) return NO_HANDLERS
  const names: string[] = []
  addRegistered(value, names)
  const found = new Set(names.flatMap((name) => handlersByName.get(name) ?? NO_HANDLERS))
  return found.size === 0 ? NO_HANDLERS : [...found]
}

/** The `@keyframes` rules of an animation, and its name under each condition of the plugins. */
export interface KeyframesRules {
  /** The rule of the name, then a rule for each condition under which the steps are written otherwise. */
  readonly rules: readonly string[]
  /** The name of the animation under each condition, by the condition, when it has another name under one; else undefined. */
  readonly names: Readonly<Record<string, string>> | undefined
}

/** The name of the animation `name` under `condition`: the name, then a hash of the condition. */
function toConditionName(name: string, condition: string): string {
  return `${name}-${hashString(condition)}`
}

/**
 * The `@keyframes` rules of the registered `name`, written as `context` says: steps given as a function are
 * resolved against the theme that `readTheme` gives for `name`, which is read only then. With plugins, or a
 * marked value in the steps that its handler writes, a
 * step keeps its declarations of no condition and those of one condition: the rule of `name` has those of
 * the default condition (the first of the plugins'), and each other condition under which the steps are
 * written otherwise gets a rule of its own, under another name.
 */
export function createKeyframesRules(
  name: string,
  readTheme: (name: string) => unknown,
  context: CompileContext
): KeyframesRules {
  const steps = registry.get(name) as KeyframesInput<unknown>
  const resolved = typeof steps === 'function' ? steps(readTheme(name)) : steps
  const handlers = readKeyframesHandlers(name)
  if (context.plugins === undefined && handlers.length === 0) {
    return { rules: [`@keyframes ${name}{${compileSteps(resolved, context)}}`], names: undefined }
  }
  const [first = '', ...others] = readPluginConditions([...(context.plugins ?? []), ...handlers])
  const base = compileSteps(resolved, { ...context, condition: first })
  const rules = [`@keyframes ${name}{${base}}`]
  const names: Record<string, string> = { [first]: name }
  for (const condition of others) {
    const text = compileSteps(resolved, { ...context, condition })
    names[condition] = text === base ? name : toConditionName(name, condition)
    if (text !== base) rules.push(`@keyframes ${names[condition]}{${text}}`)
  }
  return { rules, names: rules.length > 1 ? names : undefined }
}

/** Whether `char` can be part of an identifier: a letter, a digit, `-` or `_`. */
function isNameChar(char: string): boolean {
  const lower = char.toLowerCase()
  return (
    (lower >= 'a' && lower <= 'z') || (char >= '0' && char <= '9') || char === '-' || char === '_'
  )
}

/** `value` with each identifier that is `name` written as `other`. */
function replaceName(value: string, name: string, other: string): string {
  let text = ''
  let start = 0
  for (let index = 0; index <= value.length; index++) {
    if (index < value.length && isNameChar(value[index])) continue
    const word = value.slice(start, index)
    text += (word === name ? other : word) + value.slice(index, index + 1)
    start = index + 1
  }
  return text
}

/**
 * The value of an `animation` or `animation-name` declaration under each condition, when an animation that it
 * names has another name under a condition (`readNames` gives the names of an animation, as
 * `createKeyframesRules` does); undefined when none has.
 */
export function toAnimationValues(
  value: string,
  readNames: (name: string) => Readonly<Record<string, string>> | undefined
): Record<string, string> | undefined {
  const used: string[] = []
  addRegistered(value, used)
  let values: Record<string, string> | undefined
  for (const name of used) {
    const names = readNames(name)
    if (names === undefined) continue
    values ??= Object.fromEntries(Object.keys(names).map((condition) => [condition, value]))
    for (const [condition, other] of Object.entries(names)) {
      values[condition] = replaceName(values[condition], name, other)
    }
  }
  return values
}

/** Adds to `names` each identifier of `value` that is a registered name. */
function addRegistered(value: string, names: string[]): void {
  for (const word of value.split(/[^\w-]+/)) {
    if (registry.has(word) && !names.includes(word)) names.push(word)
  }
}

/** Where the value starts when the `animation` at `index` of `rule` begins an `animation` or `animation-name` declaration, else -1. */
function findValueStart(rule: string, index: number): number {
  const before = rule[index - 1]
  if (before !== '{' && before !== ';') return -1
  const after = index + ANIMATION.length
  if (rule[after] === ':') return after + 1
  return rule.startsWith(NAME_SUFFIX, after) ? after + NAME_SUFFIX.length : -1
}

/**
 * The registered names that the `animation` and `animation-name` declarations of `rules` (compiled rules,
 * whose declarations each end with `;`) use, in nested selectors and at-rules too, matched as whole
 * identifiers. Nothing is read while no name is registered.
 */
export function findAnimationNames(rules: readonly string[]): readonly string[] {
  if (registry.size === 0) return NONE
  const names: string[] = []
  for (const rule of rules) {
    let index = rule.indexOf(ANIMATION)
    while (index !== -1) {
      const start = findValueStart(rule, index)
      if (start !== -1) {
        const end = rule.indexOf(';', start)
        // A value with no closing `;` (text the engine did not compile) ends with the rule.
        index = end === -1 ? rule.length : end
        addRegistered(rule.slice(start, index), names)
      }
      index = rule.indexOf(ANIMATION, index + 1)
    }
  }
  return names
}
