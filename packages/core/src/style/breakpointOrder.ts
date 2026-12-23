/** Pixels in an `em` or a `rem` of a breakpoint: the browser's default font size, as in `@umber-style/react-native`. */
const EM_IN_PIXELS = 16

/** One width condition in parentheses, with no `and`, `or`, `not` or second condition. */
const SINGLE_CONDITION = /^\(([^()]*)\)$/
/** `screen and` or `all and` in front of the condition of a media query. */
const MEDIA_TYPE = /^(?:screen|all)\s+and\s+/
/** The name of a container, then white space or the condition. */
const CONTAINER_NAME = /^[a-z_][\w-]*(?=\s|\()/
const NUMBER = String.raw`(?:[0-9]+(?:\.[0-9]+)?|\.[0-9]+)`
const LENGTH = `(${NUMBER})(px|rem|em)`
const FEATURE = '(?:width|inline-size)'
/** `min-width: 600px`, `max-inline-size: 40em`. */
const PREFIXED = new RegExp(String.raw`^(min|max)-${FEATURE}\s*:\s*${LENGTH}$`)
/** `width >= 600px`. */
const FEATURE_FIRST = new RegExp(String.raw`^${FEATURE}\s*(>=|<=|>|<)\s*${LENGTH}$`)
/** `600px <= width`. */
const LENGTH_FIRST = new RegExp(String.raw`^${LENGTH}\s*(>=|<=|>|<)\s*${FEATURE}$`)

/** Which side of a width a breakpoint block holds from. */
type Bound = 'lower' | 'upper'

/** A key that is a breakpoint block: its group, which bound it is and its width in pixels. */
export interface Breakpoint {
  /** The at-rule and, for a container, its name: only blocks with the same group are ordered together. */
  readonly group: string
  readonly bound: Bound
  readonly width: number
}

/** `width` in pixels, or undefined for a unit that is not a font-relative or pixel length. */
function toPixels(amount: string, unit: string): number {
  return Number(amount) * (unit === 'px' ? 1 : EM_IN_PIXELS)
}

/** The bound and the width of the text inside the parentheses of a condition, or undefined when it is not one width bound. */
function readWidthBound(text: string): Pick<Breakpoint, 'bound' | 'width'> | undefined {
  const prefixed = PREFIXED.exec(text)
  if (prefixed) {
    return {
      bound: prefixed[1] === 'min' ? 'lower' : 'upper',
      width: toPixels(prefixed[2], prefixed[3]),
    }
  }
  const featureFirst = FEATURE_FIRST.exec(text)
  if (featureFirst) {
    const bound = featureFirst[1].startsWith('>') ? 'lower' : 'upper'
    return { bound, width: toPixels(featureFirst[2], featureFirst[3]) }
  }
  const lengthFirst = LENGTH_FIRST.exec(text)
  if (lengthFirst) {
    const bound = lengthFirst[3].startsWith('<') ? 'lower' : 'upper'
    return { bound, width: toPixels(lengthFirst[1], lengthFirst[2]) }
  }
  return undefined
}

/**
 * What `key` is as a breakpoint block: `@media`, with or without `screen and` or `all and`, or
 * `@container` with or without a name, whose only condition is one lower or upper bound of the width
 * (`min-width`, `width >= `, `600px <= width`, and the `inline-size` forms) in `px`, `em` or `rem`;
 * undefined for any other key.
 */
export function readBreakpoint(key: string): Breakpoint | undefined {
  if (!key.startsWith('@')) return undefined
  const lower = key.toLowerCase()
  const isMedia = lower.startsWith('@media')
  if (!isMedia && !lower.startsWith('@container')) return undefined
  let rest = lower.slice(isMedia ? 6 : 10)
  // `@media(` is a query; `@mediax` is another at-rule.
  if (rest !== '' && !rest.startsWith('(') && rest.trim() === rest) return undefined
  rest = rest.trim()
  let group = isMedia ? 'media' : 'container'
  if (isMedia) rest = rest.replace(MEDIA_TYPE, '')
  else {
    const name = CONTAINER_NAME.exec(rest)
    if (name) {
      group += ` ${name[0]}`
      rest = rest.slice(name[0].length).trim()
    }
  }
  const single = SINGLE_CONDITION.exec(rest)
  const condition = single === null ? undefined : readWidthBound(single[1].trim())
  return condition && { group, ...condition }
}

/**
 * `keys` with the breakpoint blocks among them put in the order that makes the widest match win: those
 * that hold from a lower width ascending, those that hold up to an upper width descending, each kind of
 * at-rule (and each name of a container) on its own. They are reassigned within the places they already
 * hold, so every other key stays where it is relative to everything; blocks of one width keep their
 * order. Returns `keys` itself when nothing moves.
 */
export function orderBreakpoints(keys: readonly string[]): readonly string[] {
  // Most styles have no at-rule: they make nothing.
  if (!keys.some((key) => key.startsWith('@'))) return keys
  const found = new Map<string, { places: number[]; blocks: { key: string; width: number }[] }>()
  keys.forEach((key, place) => {
    const breakpoint = readBreakpoint(key)
    if (breakpoint === undefined) return
    const id = `${breakpoint.bound} ${breakpoint.group}`
    const entry = found.get(id) ?? { places: [], blocks: [] }
    entry.places.push(place)
    entry.blocks.push({ key, width: breakpoint.width })
    found.set(id, entry)
  })
  let ordered: string[] | undefined
  for (const [id, { places, blocks }] of found) {
    if (blocks.length < 2) continue
    const sign = id.startsWith('lower') ? 1 : -1
    blocks.sort((a, b) => sign * (a.width - b.width))
    places.forEach((place, index) => {
      if (keys[place] === blocks[index].key) return
      ordered ??= [...keys]
      ordered[place] = blocks[index].key
    })
  }
  return ordered ?? keys
}
