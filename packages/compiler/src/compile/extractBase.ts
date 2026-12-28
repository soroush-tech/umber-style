import {
  type Cache,
  createCache,
  createMemorySheet,
  type Engine,
  type StyleInput,
} from '@umber-style/core'
import {
  isMarkedValue,
  isStyledTag,
  readCondition,
  readStyleArguments,
  readStyledDefinition,
  splitLeading,
  type StyledMarks,
} from '@umber-style/core/internal'
import { type BasePlan, createPlanStamp, isBaseThemed } from '../basePlan'

/** The static base of one styled component, as the engine writes it. */
export interface CompiledBase {
  readonly classes: readonly string[]
  /** The names of the animations that the classes use. */
  readonly keyframes: readonly string[]
  /** The variables that the rules read. */
  readonly variables: readonly string[]
  /** The text of the CSS file: the order of the layers, the `@keyframes` rules, the rules of the classes. */
  readonly css: string
  /** What the browser is told, so that it does not work the base out again; or why it has to. */
  readonly plan: BasePlan | string
}

/** An address that Vite would rewrite, or that a browser reads relative to the file it is in. */
const MOVED_ADDRESS = /image-set\(|url\(\s*["']?(?!["']|data:|https?:|#)/i

/** The variable of a live value: its name may hold a count, which is another one in the browser. */
const LIVE_VARIABLE = /-value-/

/**
 * Whether `style` has a rule for the name of a theme or for a color scheme (`when('dark')`, `whenScheme`), at
 * any depth: it is written from the theme set of the page, which a `ThemeProvider` registers and no build has.
 */
function readsThemeSet(style: unknown): boolean {
  if (typeof style !== 'object' || style === null) return false
  return Object.entries(style).some(([key, value]) => {
    const kind = readCondition(key)?.kind
    return kind === 'name' || kind === 'scheme' || readsThemeSet(value)
  })
}

/**
 * Whether `style` holds, at any depth, a marked value whose handler has to run in the browser: the browser
 * writes no rule of a class of a CSS file, so only a style function that it runs can reach the value.
 */
function hasBrowserEffect(style: unknown): boolean {
  if (isMarkedValue(style)) return style.handler?.hasBrowserEffect === true
  if (typeof style !== 'object' || style === null) return false
  return Object.values(style).some(hasBrowserEffect)
}

/** The variables that `rules` read, found as a cache finds them. */
function readVariables(rules: readonly string[]): readonly string[] {
  const cache = createCache({ sheet: createMemorySheet() })
  cache.insertOnce('rules', rules)
  return [...cache.usedVariables]
}

/**
 * What gives the static base of a styled component of `engine`, or undefined for one that has none. It
 * throws what a style threw when that left no base, and for a base that a CSS file cannot hold.
 *
 * The engine itself says what the base is: it works over a view of its cache that makes no props class
 * (`cssWith`), so the class name of an element is the base alone. A style function that throws, as one
 * that needs its props does here, reads a prop, which is where the engine ends the base.
 */
export function createBaseExtractor(
  engine: Engine<object>
): (component: StyledMarks<unknown>) => CompiledBase | undefined {
  const { cache } = engine
  const baseOnly: Cache = { ...cache, cssWith: () => '', withStyleOptions: () => baseOnly }
  const baseEngine = engine.withCache(baseOnly)

  /** The plan of a component whose base is `leading`, with the style list `list`; or why it can have none. */
  const readPlan = (
    list: readonly StyleInput[],
    leading: string,
    { classes, variables }: Pick<CompiledBase, 'classes' | 'variables'>
  ): BasePlan | string => {
    if (classes.join(' ') !== leading) return 'its styles hold a class name'
    if (variables.some((name) => LIVE_VARIABLE.test(name))) return 'its base reads a live value'
    if (classes.some((name) => readsThemeSet(cache.registered.get(name)))) {
      return 'its base has a rule for a theme name or a color scheme'
    }
    const isDynamic = list.some((style) => typeof style === 'function')
    const end = isDynamic ? splitLeading(list, {}, engine.refs).propsFrom : list.length
    const propsFrom = end < list.length ? end : undefined
    const isThemed = isBaseThemed(list, propsFrom)
    // An object base needs no such rule: its module makes the value in the browser.
    if (isThemed && classes.some((name) => hasBrowserEffect(cache.registered.get(name)))) {
      return 'its base is a function and holds a value that has to run in the browser'
    }
    const stamp = createPlanStamp(cache, isThemed ? () => engine.refs : undefined)
    if (stamp === undefined) return 'the theme cannot be written as text'
    return { stamp, leading, propsFrom }
  }

  return (component) => {
    const failures: unknown[] = []
    const guard = (styles: readonly StyleInput[] = []) =>
      styles.map((style) => {
        if (typeof style !== 'function') return style
        return (argument: Record<string, unknown>) => {
          try {
            return (style as (given: object) => unknown)(argument)
          } catch (error) {
            failures.push(error)
            Reflect.get(argument, 'children')
            return undefined
          }
        }
      }) as StyleInput[]
    const definition = readStyledDefinition(component)
    const { options = {}, args, tag } = definition ?? { args: component._styles, tag: undefined }
    const inherited = isStyledTag(tag) ? tag._styles : undefined
    const styler = baseEngine.createStyler(
      options,
      guard(readStyleArguments(args)),
      guard(inherited)
    )
    const leading = styler.getClassName({})
    const names = leading.split(' ')
    // A class name that the styles were given as text has no rule here.
    const classes = names.filter((name) => cache.getRules(name).length > 0)
    if (classes.length === 0) {
      if (failures.length > 0) throw failures[0]
      return undefined
    }
    const keyframes = [...new Set(classes.flatMap((name) => cache.getAnimations(name)))]
    const rules = [...keyframes, ...classes].flatMap((id) => cache.getRules(id))
    const text = rules.join('')
    if (MOVED_ADDRESS.test(text)) {
      throw new Error(
        'its styles hold an address (url() or image-set()) that a CSS file would change'
      )
    }
    const variables = readVariables(rules)
    const plan = definition
      ? readPlan(styler.styles, leading, { classes, variables })
      : 'it is not what styled() returned'
    return { classes, keyframes, variables, css: cache.layerOrder + text, plan }
  }
}
