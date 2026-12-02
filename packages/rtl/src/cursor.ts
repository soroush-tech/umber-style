import { mapWords } from './values'

/** Each cursor keyword that points to a side, by the keyword that points to the other side. */
const MIRRORED: Readonly<Record<string, string>> = {
  'e-resize': 'w-resize',
  'w-resize': 'e-resize',
  'ne-resize': 'nw-resize',
  'nw-resize': 'ne-resize',
  'se-resize': 'sw-resize',
  'sw-resize': 'se-resize',
  'nesw-resize': 'nwse-resize',
  'nwse-resize': 'nesw-resize',
}

/** The `cursor` value `value` for the other side: an east keyword becomes the west one, and the other way round. */
export function flipCursor(value: string): string {
  return mapWords(value, (word) => (Object.hasOwn(MIRRORED, word) ? MIRRORED[word] : word))
}
