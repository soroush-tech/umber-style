/** How many times one styled component is made within `REPEAT_SPAN` before it is warned about. */
export const REPEAT_LIMIT = 3

/** The span, in milliseconds, in which `REPEAT_LIMIT` creations make a component a repeated one. */
export const REPEAT_SPAN = 1000

/** The text of one style as the key of a component reads it: a function by its source, an object by its JSON. */
function describeStyle(style: unknown): string {
  if (typeof style === 'function') return String(style)
  try {
    return JSON.stringify(style) ?? ''
  } catch {
    return ''
  }
}

/**
 * A function that is told, for each styled component made, its label and its styles, and warns through
 * `warn` when the same component (the same label and the same styles, functions by their source) was made
 * `REPEAT_LIMIT` times within `REPEAT_SPAN` ms. For development only: its caller makes it only then. See
 * `repeatedStyled.md`.
 */
export function createRepeatWatch(
  warn: (key: string, message: string) => void,
  now: () => number = Date.now
): (label: string, styles: readonly unknown[]) => void {
  const made = new Map<string, number[]>()
  return (label, styles) => {
    const key = `${label}\0${styles.map(describeStyle).join('\0')}`
    const time = now()
    const recent = (made.get(key) ?? []).filter((then) => time - then < REPEAT_SPAN)
    recent.push(time)
    made.set(key, recent)
    if (recent.length < REPEAT_LIMIT) return
    const name = label ? `"${label}"` : 'with no label'
    const message = `A styled component ${name} was made ${REPEAT_LIMIT} times within ${REPEAT_SPAN} ms with the same styles: styled() is called again and again, as when it is called inside a render, so each render makes a new component, which is mounted again, and its style work starts over (the input memo too). Make it once, at module scope or inside useMemo.`
    warn(key, message)
  }
}
