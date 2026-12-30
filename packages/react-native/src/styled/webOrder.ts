import { orderBreakpoints } from '@umber-style/core/internal'
import { matchesCondition, type NativeCondition, type InteractionState } from '../state'
import { assignInOrder, COVERS, type NativeStyleObject } from '../native'
import type { WindowState } from '../window'
import { matchesMedia, mergeNativePart, readPartKey, type PartKey } from './toNativeStyle'

/** A block of the styles of a list merged as one, as the web merges them into one class: its blocks by key, in the order they first came. */
export interface Block {
  /** The keys that lead to the block, which name it. */
  readonly path: string
  /** The blocks written in it, by key. */
  readonly blocks: Map<string, Block>
  /** Where its rules would be written among all those of the list; set once every item was read. */
  order: number
}

/** The declarations of one block of one item that apply, and what decides them against others. */
export interface Layer {
  readonly style: NativeStyleObject
  readonly block: Block
  /** How many state and attribute keys lead to the block: each adds to the specificity of its rule. */
  readonly states: number
  /** Whether a theme or a provider's color scheme leads to it: its rule is scoped, which beats one that is not. */
  readonly isScoped: boolean
}

/** What says which blocks apply. */
export interface BlockContext {
  readonly condition: NativeCondition | undefined
  readonly state: WindowState | undefined
  readonly interaction: InteractionState | undefined
  readonly remBase: number
  /** Every block is taken to apply: for what the order of styles can be, whatever a render is like. */
  readonly isEvery?: boolean
}

/** An empty block at `path`. */
export function createBlock(path = ''): Block {
  return { path, blocks: new Map(), order: 0 }
}

/** Whether a block under the key `part` is scoped on the web: a theme, a name, or a scheme that a provider decides. */
function isScope(part: PartKey, condition: NativeCondition | undefined): boolean {
  if (part.kind === 'theme' || part.kind === 'name') return true
  return part.kind === 'scheme' && condition?.colorScheme !== undefined
}

/**
 * Adds to `layers` the declarations of `source` and of its blocks that apply, each made native by
 * `convert`. `under` is the block `source` is, with what the keys that lead to it add to its rules.
 */
export function addLayers(
  source: Record<string, unknown>,
  under: Omit<Layer, 'style'>,
  context: BlockContext,
  convert: (declarations: Record<string, unknown>, path: string) => NativeStyleObject,
  layers: Layer[]
): void {
  const { condition, state, interaction, remBase } = context
  const { block, states, isScoped } = under
  const plain: Record<string, unknown> = {}
  const applied: [string, PartKey, Record<string, unknown>][] = []
  for (const [key, value] of Object.entries(mergeNativePart(source))) {
    const part = typeof value === 'object' && value !== null ? readPartKey(key) : undefined
    if (part === undefined) plain[key] = value
    else if (
      context.isEvery ||
      matchesCondition(key, condition, interaction) ||
      matchesMedia(key, state, remBase)
    ) {
      applied.push([key, part, value as Record<string, unknown>])
    }
  }
  if (Object.keys(plain).length > 0) {
    layers.push({ style: convert(plain, block.path), block, states, isScoped })
  }
  for (const [key, part, value] of applied) {
    let child = block.blocks.get(key)
    if (child === undefined) {
      child = createBlock(`${block.path}>${key}`)
      block.blocks.set(key, child)
    }
    const isState = part.kind === 'state' || part.kind === 'attribute'
    const next = {
      block: child,
      states: isState ? states + 1 : states,
      isScoped: isScoped || isScope(part, condition),
    }
    addLayers(value, next, context, convert, layers)
  }
}

/** Numbers `block` and the blocks in it from `from`, in the order the web writes their rules; returns the next number. */
function numberBlocks(block: Block, from: number): number {
  block.order = from
  let next = from + 1
  for (const key of orderBreakpoints([...block.blocks.keys()])) {
    next = numberBlocks(block.blocks.get(key) as Block, next)
  }
  return next
}

/** How the cascade of the web orders two layers: the specificity, then the scope, then the place of the rule. */
function compareLayers(first: Layer, second: Layer): number {
  return (
    first.states - second.states ||
    Number(first.isScoped) - Number(second.isScoped) ||
    first.block.order - second.block.order
  )
}

/** Whether `style` has a key of `other`, or one that covers one of them. */
function touches(style: object, other: object): boolean {
  return Object.keys(style).some(
    (key) => key in Object(other) || !!COVERS.get(key)?.some((name) => name in Object(other))
  )
}

/** Whether a layer of an earlier item must win over one of a later item that writes the same key. */
function isOvertaken(items: readonly (readonly Layer[])[]): boolean {
  const earlier: Layer[] = []
  for (const layers of items) {
    const isLost = layers.some((layer) =>
      earlier.some(
        (before) =>
          compareLayers(before, layer) > 0 &&
          (touches(before.style, layer.style) || touches(layer.style, before.style))
      )
    )
    if (isLost) return true
    earlier.push(...layers)
  }
  return false
}

/**
 * Whether the layers of `items` as written, one after the other, give some key another value than the
 * web does: a later layer writes what an earlier one must win.
 */
export function isMisordered(items: readonly (readonly Layer[])[], root: Block): boolean {
  numberBlocks(root, 0)
  return isOvertaken(items.flat().map((layer) => [layer]))
}

/**
 * The styles of a list, given the layers of each item and the block `root` they were added under, so
 * that the later of two keys is the one the web gives: one style for each item, its layers merged in
 * that order; where an earlier item must win over a later one, every layer apart, in that order. `merge`
 * makes one style of the layers of an item.
 */
export function orderAsWeb(
  items: readonly Layer[][],
  root: Block,
  merge: (layers: readonly Layer[]) => NativeStyleObject
): NativeStyleObject[] {
  numberBlocks(root, 0)
  for (const layers of items) layers.sort(compareLayers)
  if (isOvertaken(items)) {
    return items
      .flat()
      .sort(compareLayers)
      .map((layer) => layer.style)
  }
  return items.filter((layers) => layers.length > 0).map(merge)
}

/** The styles of `layers` merged into one, a later shorthand covering the longhands before it. */
export function mergeLayers(layers: readonly Layer[]): NativeStyleObject {
  if (layers.length === 1) return layers[0].style
  const merged = {}
  for (const { style } of layers) assignInOrder(merged, style)
  return merged as NativeStyleObject
}
