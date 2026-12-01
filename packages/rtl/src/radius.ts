import { splitWords } from './values'

/**
 * The radii of one axis of `border-radius` (top-left, top-right, bottom-right, bottom-left, with the
 * shorter forms of CSS) for the other side: each corner takes the radius of its mirror.
 */
function mirrorCorners(radii: readonly string[]): readonly string[] {
  if (radii.length === 2) return [radii[1], radii[0]]
  // Three values: the bottom-left corner is the top-right one, which is now written out.
  if (radii.length === 3) return [radii[1], radii[0], radii[1], radii[2]]
  if (radii.length === 4) return [radii[1], radii[0], radii[3], radii[2]]
  return radii
}

/**
 * The `border-radius` value `value` for the other side: the radii of each axis, before and after a `/`,
 * mirrored. A value that changes is written again with one space between its words.
 */
export function flipRadius(value: string): string {
  const { words, gaps } = splitWords(value)
  const isImportant = words.at(-1) === '!important'
  const radii = isImportant ? words.slice(0, -1) : words
  const slash = gaps.findIndex((gap) => gap.includes('/'))
  const axes = slash === -1 ? [radii] : [radii.slice(0, slash), radii.slice(slash)]
  const mirrored = axes.map(mirrorCorners)
  if (mirrored.every((axis, index) => axis.join(' ') === axes[index].join(' '))) return value
  const text = mirrored.map((axis) => axis.join(' ')).join(' / ')
  return isImportant ? `${text} !important` : text
}
