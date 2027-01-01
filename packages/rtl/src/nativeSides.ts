import type { RtlOptions } from './switches'

/** The switch of a key that names a side, then the key of the start and of the end that take its place under `rtl`. */
type Side = readonly [switchName: keyof RtlOptions, mirrored: string, written: string]

/** The two keys of `name`, which holds `Left` for the left one: under `rtl` the start is on the right, the end on the left. */
function pairOf(
  switchName: keyof RtlOptions,
  name: (side: string) => string
): (readonly [string, Side])[] {
  const [start, end] = [name('Start'), name('End')]
  return [
    [name('Left'), [switchName, start, end]],
    [name('Right'), [switchName, end, start]],
  ]
}

/** Each key that names a side of the element. */
const SIDES = new Map<string, Side>([
  ...pairOf('margin', (side) => `margin${side}`),
  ...pairOf('padding', (side) => `padding${side}`),
  ...pairOf('inset', (side) => side.toLowerCase()),
  ...pairOf('border', (side) => `border${side}Width`),
  ...pairOf('border', (side) => `border${side}Color`),
  ...pairOf('borderRadius', (side) => `borderTop${side}Radius`),
  ...pairOf('borderRadius', (side) => `borderBottom${side}Radius`),
])

/**
 * The key that puts a value of `key` on its side under `rtl`: the other side from the one it names, or with
 * `isWritten` (a value of `dir()` or `keep()`) the one it names. A key that names no side, or whose kind is off, is itself.
 */
export function turnKey(key: string, isWritten: boolean, switches: Required<RtlOptions>): string {
  const side = SIDES.get(key)
  if (side === undefined || !switches[side[0]]) return key
  return isWritten ? side[2] : side[1]
}
