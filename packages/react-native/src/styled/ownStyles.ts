import type { NativeCondition, InteractionState } from '../state'
import { COVERS, markEms, type NativeStyleObject } from '../native'
import { readWindowState, type WindowState } from '../window'
import { createResolvedCache } from './entryParts'
import { registerStyles } from './registerStyles'
import type { Kind, StyleResult } from './styledParts'
import { collectKeys, mergeNativePart, toNativeStyle, type NativeSettings } from './toNativeStyle'
import {
  addLayers,
  createBlock,
  isMisordered,
  mergeLayers,
  orderAsWeb,
  type BlockContext,
  type Layer,
} from './webOrder'

/** What the styles of one component are made from. */
export interface OwnStylesOptions {
  /** The styles of the component, in order. */
  readonly styles: readonly unknown[]
  /** What each of them is. */
  readonly kinds: readonly Kind[]
  /** The media query keys of the object styles, which the key of a render starts with. */
  readonly queries: readonly string[]
  readonly settings: NativeSettings
  /** A style as the element is given it: through the plugins. */
  readonly directed: (style: NativeStyleObject) => NativeStyleObject
}

/** The keys of one block, whatever their values: what two blocks can both set. */
function readPlaces(declarations: Record<string, unknown>): NativeStyleObject {
  const places: Record<string, true> = {}
  // A shorthand of motion and its longhands set the same things: they count as one key.
  for (const key in declarations) {
    const motion = key.startsWith('animation') ? 'animation' : 'transition'
    places[key.startsWith(motion) ? motion : key] = true
  }
  return places as NativeStyleObject
}

/**
 * Whether the styles as written, one after the other, can give a key another value than the web does,
 * with every block taken to apply. `colorScheme` is the one a provider decides, under which a scheme block
 * is scoped.
 */
function isOutOfOrder(
  styles: readonly unknown[],
  remBase: number,
  colorScheme: string | undefined
): boolean {
  const root = createBlock()
  const top = { block: root, states: 0, isScoped: false }
  const context: BlockContext = {
    condition: { colorScheme } as NativeCondition,
    state: undefined,
    interaction: undefined,
    remBase,
    isEvery: true,
  }
  const items = styles.map((style) => {
    const layers: Layer[] = []
    if (style) addLayers(style as Record<string, unknown>, top, context, readPlaces, layers)
    return layers
  })
  return isMisordered(items, root)
}

/** For each function style of `styles`, the keys that the blocks of the object styles before it set. */
function readHidden(
  styles: readonly unknown[],
  kinds: readonly Kind[],
  remBase: number
): (ReadonlySet<string> | undefined)[] {
  const keys = new Set<string>()
  const context: BlockContext = {
    condition: undefined,
    state: undefined,
    interaction: undefined,
    remBase,
    isEvery: true,
  }
  return styles.map((style, index) => {
    if (kinds[index] === 'function') return keys.size > 0 ? new Set(keys) : undefined
    const layers: Layer[] = []
    const top = { block: createBlock(), states: 0, isScoped: false }
    if (style) addLayers(style as Record<string, unknown>, top, context, readPlaces, layers)
    for (const { block, style: places } of layers) {
      if (block === top.block) continue
      for (const key of Object.keys(places)) {
        keys.add(key)
        for (const covered of COVERS.get(key) ?? []) keys.add(covered)
      }
    }
    return undefined
  })
}

/** Whether the plain `result` of a function style writes one of `keys`, or a shorthand of one. */
function isHiding(result: StyleResult, keys: ReadonlySet<string> | undefined): boolean {
  if (keys === undefined || !result) return false
  const places = readPlaces(mergeNativePart(result))
  return Object.keys(places).some(
    (key) => keys.has(key) || !!COVERS.get(key)?.some((covered) => keys.has(covered))
  )
}

/**
 * The styles of one component, resolved for a render, in the order the element is given them: one for each
 * style, each through `directed`. Where a later style, or block, would hide what the web lets win, the
 * declarations are put in the order of the web (`webOrder.ts`). The object styles that are fixed are
 * registered when this is made.
 */
export function createOwnStyles(options: OwnStylesOptions) {
  const { styles, kinds, queries, settings, directed } = options
  const { remBase } = settings

  /** The object styles of `kind`, resolved for `state` and registered with the platform. */
  const register = (kind: Kind, state?: WindowState): Record<string, NativeStyleObject> => {
    const pairs = styles.flatMap((style, index) =>
      kinds[index] === kind && style
        ? [
            [
              `s${index}`,
              toNativeStyle(style as Record<string, unknown>, undefined, settings, state),
            ],
          ]
        : []
    )
    return registerStyles(pairs as [string, NativeStyleObject][])
  }
  const registered = register('fixed')
  const byWindow = new Map<string, Record<string, NativeStyleObject>>()

  /** The styles that depend on the window only, for the key of a render: registered once for each set of matching queries. */
  const readWindowStyles = (key: string) => {
    const windowKey = key.slice(0, queries.length)
    let found = byWindow.get(windowKey)
    if (found === undefined) {
      found = register('window', readWindowState())
      byWindow.set(windowKey, found)
    }
    return found
  }

  const readCached = createResolvedCache()

  /**
   * The object style at `index`, which has condition or state keys, resolved for the render: made once
   * for each theme of the condition, color scheme of the provider, key of the window (the queries that
   * match, and the system color scheme where it is read) and set of states, and the same object after.
   * The style is fixed when the component is made, as the fixed styles are, and what resolves it reads
   * nothing else, so the resolved style is the same.
   */
  const readResolved = (
    index: number,
    key: string,
    condition: NativeCondition,
    state: WindowState | undefined,
    interaction: InteractionState | undefined
  ): NativeStyleObject =>
    readCached(`${index}|${key}`, condition, interaction, () => {
      const style = styles[index] as Record<string, unknown>
      return toNativeStyle(style, condition, settings, state, interaction)
    })

  /** Each style resolved apart, in the order written: the last of a key wins. */
  const resolveEach = (
    key: string,
    condition: NativeCondition | undefined,
    results: StyleResult[] | undefined,
    state: WindowState | undefined,
    interaction?: InteractionState
  ) =>
    styles.flatMap((_style, index) => {
      switch (kinds[index]) {
        case 'fixed':
          return [directed(registered[`s${index}`])]
        case 'window':
          return [directed(readWindowStyles(key)[`s${index}`])]
        case 'conditional':
          // A conditional style is rendered by a component that reads the condition: there is one.
          return [
            directed(readResolved(index, key, condition as NativeCondition, state, interaction)),
          ]
        default: {
          const result = (results as StyleResult[])[index]
          return result
            ? [directed(toNativeStyle(result, condition, settings, state, interaction))]
            : []
        }
      }
    })

  // The blocks of the object styles as native styles, by their place: made once each.
  const blocks = new Map<string, NativeStyleObject>()

  /** The declarations of the block at `path` of the object style at `index` as a native style. */
  const readBlock = (index: number, path: string, declarations: Record<string, unknown>) => {
    // A fixed style is one block, which is the registered one.
    if (kinds[index] === 'fixed') return registered[`s${index}`]
    let block = blocks.get(`${index}${path}`)
    if (block === undefined) {
      block = toNativeStyle(declarations, undefined, settings)
      blocks.set(`${index}${path}`, block)
    }
    return block
  }

  /** The styles resolved block by block and put in the order of the web. */
  const resolveAsWeb = (
    condition: NativeCondition | undefined,
    results: StyleResult[] | undefined,
    state: WindowState | undefined,
    interaction: InteractionState | undefined
  ): NativeStyleObject[] => {
    const root = createBlock()
    const top = { block: root, states: 0, isScoped: false }
    const context = { condition, state, interaction, remBase }
    const items = styles.map((style, index) => {
      const isRun = kinds[index] === 'function'
      const source = isRun ? (results as StyleResult[])[index] : style
      const layers: Layer[] = []
      if (source) {
        const convert = isRun
          ? (declarations: Record<string, unknown>) =>
              toNativeStyle(declarations, undefined, settings)
          : (declarations: Record<string, unknown>, path: string) =>
              readBlock(index, path, declarations)
        addLayers(source as Record<string, unknown>, top, context, convert, layers)
      }
      return layers
    })
    const ordered = orderAsWeb(items, root, mergeLayers)
    // A style merged of blocks is a new object, which may hold an em.
    markEms(ordered)
    return ordered
  }

  const hasParts = kinds.includes('window') || kinds.includes('conditional')
  // Whether the object styles alone are out of order is known now, with a provider's scheme or none.
  const objects = styles.map((style, i) => (kinds[i] === 'function' ? undefined : style))
  const isMisplaced =
    hasParts &&
    [undefined, 'dark'].some((colorScheme) => isOutOfOrder(objects, remBase, colorScheme))
  // For each function style, the keys that a block of an object style before it can set.
  const hidden = hasParts ? readHidden(styles, kinds, remBase) : []

  /** Whether the order matters for the styles as the functions of this render made them. */
  const isRunMisplaced = (results: StyleResult[], colorScheme: string | undefined) => {
    // What the functions returned with a part of its own is checked whole.
    if (results.some((result) => !!result && collectKeys(result) !== undefined)) {
      const made = styles.map((style, i) => (kinds[i] === 'function' ? results[i] : style))
      return isOutOfOrder(made, remBase, colorScheme)
    }
    // A plain result adds one case: it writes a key that a block before it can set.
    return isMisplaced || hidden.some((keys, i) => isHiding(results[i], keys))
  }

  /**
   * The styles of a render, for the key of the render, the providers, what the function styles returned,
   * the window and what the component is doing.
   */
  return (
    key: string,
    condition: NativeCondition | undefined,
    results: StyleResult[] | undefined,
    state: WindowState | undefined,
    interaction?: InteractionState
  ): NativeStyleObject[] => {
    if (results === undefined) {
      if (!isMisplaced) return resolveEach(key, condition, results, state, interaction)
      // Kept as the resolved styles are, by all that resolving reads. A component with media blocks
      // and no condition is given no window: it is read here, as for its registered styles.
      const make = () => resolveAsWeb(condition, results, state ?? readWindowState(), interaction)
      const kept = readCached(`all|${key}`, condition, interaction, make as never)
      return (kept as unknown as NativeStyleObject[]).map(directed)
    }
    return isRunMisplaced(results, condition?.colorScheme)
      ? resolveAsWeb(condition, results, state, interaction).map(directed)
      : resolveEach(key, condition, results, state, interaction)
  }
}
