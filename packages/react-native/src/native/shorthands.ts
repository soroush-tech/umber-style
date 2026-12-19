/** The keys that each side-based family writes: `margin`, `padding`. */
const SPACING_FAMILIES = ['margin', 'padding']

/** The keys of one family on the two axes, then its two-sided forms; each shorthand covers what it sets. */
function addSpacing(covers: Map<string, readonly string[]>, family: string): void {
  const horizontal = [
    `${family}Left`,
    `${family}Right`,
    `${family}Start`,
    `${family}End`,
    `${family}InlineStart`,
    `${family}InlineEnd`,
  ]
  const vertical = [`${family}Top`, `${family}Bottom`, `${family}BlockStart`, `${family}BlockEnd`]
  // The two names of one axis cover each other: the later one sets both sides.
  const inline = [...horizontal, `${family}Horizontal`]
  const block = [...vertical, `${family}Vertical`]
  covers.set(`${family}Horizontal`, [...horizontal, `${family}Inline`])
  covers.set(`${family}Inline`, inline)
  covers.set(`${family}Vertical`, [...vertical, `${family}Block`])
  covers.set(`${family}Block`, block)
  covers.set(family, [
    ...horizontal,
    ...vertical,
    `${family}Horizontal`,
    `${family}Inline`,
    `${family}Vertical`,
    `${family}Block`,
  ])
}

/** The keys each shorthand covers: the ones it sets, so that a later shorthand beats an earlier longhand. */
function createCovers(): ReadonlyMap<string, readonly string[]> {
  const covers = new Map<string, readonly string[]>()
  for (const family of SPACING_FAMILIES) addSpacing(covers, family)
  const insetBlock = ['top', 'bottom', 'insetBlockStart', 'insetBlockEnd']
  const insetInline = ['left', 'right', 'start', 'end', 'insetInlineStart', 'insetInlineEnd']
  covers.set('insetBlock', insetBlock)
  covers.set('insetInline', insetInline)
  covers.set('inset', [...insetBlock, ...insetInline, 'insetBlock', 'insetInline'])
  const sides = ['Top', 'Right', 'Bottom', 'Left', 'Start', 'End']
  covers.set(
    'borderWidth',
    sides.map((side) => `border${side}Width`)
  )
  const blockColors = [
    'borderTopColor',
    'borderBottomColor',
    'borderBlockStartColor',
    'borderBlockEndColor',
  ]
  covers.set('borderBlockColor', blockColors)
  covers.set('borderColor', [
    ...sides.map((side) => `border${side}Color`),
    ...blockColors,
    'borderBlockColor',
  ])
  const corners = ['Top', 'Bottom'].flatMap((block) =>
    ['Left', 'Right', 'Start', 'End'].map((inline) => `border${block}${inline}Radius`)
  )
  const logical = ['Start', 'End'].flatMap((block) =>
    ['Start', 'End'].map((inline) => `border${block}${inline}Radius`)
  )
  covers.set('borderRadius', [...corners, ...logical])
  covers.set('gap', ['rowGap', 'columnGap'])
  return covers
}

/**
 * The shorthands of a native style and the keys each covers. A key not here covers nothing; `flex` is not
 * here, since React Native's `flex` is not CSS's. `marginLeft` and `marginStart` are not paired: telling
 * which of them wins needs the direction, which the platform knows.
 */
export const COVERS: ReadonlyMap<string, readonly string[]> = createCovers()

/**
 * Like `Object.assign(target, source)`, with the order of the web: for each key of `source`, the keys it
 * covers are removed from `target`, and a key that `target` has is written again at the end. Returns `target`.
 */
export function assignInOrder<T extends object>(target: T, source: object): T {
  const into = target as Record<string, unknown>
  for (const [key, value] of Object.entries(source)) {
    const covered = COVERS.get(key)
    if (covered) for (const name of covered) delete into[name]
    delete into[key]
    into[key] = value
  }
  return target
}

/** Removes from `style`, in place, each key that a key written after it covers. Returns `style`. */
export function dropCoveredKeys<T extends object>(style: T): T {
  const seen = new Set<string>()
  const into = style as Record<string, unknown>
  for (const key of Object.keys(style)) {
    const covered = COVERS.get(key)
    if (covered) {
      for (const name of covered) {
        if (seen.delete(name)) delete into[name]
      }
    }
    seen.add(key)
  }
  return style
}

/**
 * `list`, a list of styles, where an entry that has a key that a later entry covers is copied without
 * that key. Entries that are not plain objects (a number, an array) stay as they are. When nothing
 * conflicts it returns `list` itself and copies nothing.
 */
export function dropCovered<T>(list: readonly T[]): readonly T[] {
  let covered: Set<string> | undefined
  let result: T[] | undefined
  for (let index = list.length - 1; index >= 0; index--) {
    const entry = list[index]
    if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) continue
    let own: object = entry
    const copy = covered && copyWithout(entry, covered)
    if (copy) {
      result ??= [...list]
      result[index] = copy as T
      own = copy
    }
    covered = addCovered(own, covered)
  }
  return result ?? list
}

/** A copy of `entry` without the keys in `covered`; `undefined` when it has none of them. */
function copyWithout(entry: object, covered: ReadonlySet<string>): object | undefined {
  let copy: Record<string, unknown> | undefined
  for (const key of Object.keys(entry)) {
    if (!covered.has(key)) continue
    copy ??= { ...entry } as Record<string, unknown>
    delete copy[key]
  }
  return copy
}

/** `covered` with the keys that the shorthands of `entry` cover; made when the first one is found. */
function addCovered(entry: object, covered: Set<string> | undefined): Set<string> | undefined {
  let into = covered
  for (const key of Object.keys(entry)) {
    const names = COVERS.get(key)
    if (!names) continue
    into ??= new Set()
    for (const name of names) into.add(name)
  }
  return into
}
