import {
  type Cache,
  createCache,
  createMemorySheet,
  type Engine,
  type StyleInput,
} from '@umber-style/core'

/** The static base of one styled component, as the engine writes it. */
export interface CompiledBase {
  readonly classes: readonly string[]
  /** The names of the animations that the classes use. */
  readonly keyframes: readonly string[]
  /** The variables that the rules read. */
  readonly variables: readonly string[]
  /** The text of the CSS file: the order of the layers, the `@keyframes` rules, the rules of the classes. */
  readonly css: string
}

/** An address that Vite would rewrite, or that a browser reads relative to the file it is in. */
const MOVED_ADDRESS = /image-set\(|url\(\s*["']?(?!["']|data:|https?:|#)/i

/** The variables that `rules` read, found as a cache finds them. */
function readVariables(rules: readonly string[]): readonly string[] {
  const cache = createCache({ sheet: createMemorySheet() })
  cache.insertOnce('rules', rules)
  return [...cache.usedVariables]
}

/**
 * What gives the static base of a component of `engine` from its styles (`_styles`), or undefined for one
 * that has none. It throws what a style threw when that left no base, and for a base that a CSS file
 * cannot hold.
 *
 * The engine itself says what the base is: it works over a view of its cache that makes no props class
 * (`cssWith`), so the class name of an element is the base alone. A style function that throws, as one
 * that needs its props does here, reads a prop, which is where the engine ends the base.
 */
export function createBaseExtractor(
  engine: Engine<object>
): (styles: readonly StyleInput[]) => CompiledBase | undefined {
  const { cache } = engine
  const baseOnly: Cache = { ...cache, cssWith: () => '', withStyleOptions: () => baseOnly }
  const baseEngine = engine.withCache(baseOnly)
  return (styles) => {
    const failures: unknown[] = []
    const guarded = styles.map((style) => {
      if (typeof style !== 'function') return style
      return (argument: Record<string, unknown>) => {
        try {
          return (style as (given: object) => unknown)(argument)
        } catch (error) {
          failures.push(error)
          return void argument.children
        }
      }
    }) as StyleInput[]
    const names = baseEngine.createStyler({}, guarded).getClassName({}).split(' ')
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
    return { classes, keyframes, variables: readVariables(rules), css: cache.layerOrder + text }
  }
}
