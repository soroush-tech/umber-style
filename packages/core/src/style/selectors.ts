/** Splits `selector` on the commas that are not inside brackets or parentheses. */
function splitSelectors(selector: string): string[] {
  const parts: string[] = []
  let depth = 0
  let start = 0
  for (let index = 0; index < selector.length; index++) {
    const char = selector[index]
    if (char === '(' || char === '[') depth++
    else if (char === ')' || char === ']') depth--
    else if (char === ',' && depth === 0) {
      parts.push(selector.slice(start, index).trim())
      start = index + 1
    }
  }
  parts.push(selector.slice(start).trim())
  return parts
}

/** `selector` as the engine writes a selector list: each part trimmed, joined by `,` with no space (`html, body` is `html,body`). */
export function toSelectorText(selector: string): string {
  return splitSelectors(selector).join(',')
}

/** The selector of one part of a key inside one parent: `&` is the parent, a leading colon is the parent itself, anything else is a descendant. */
export function joinSelector(one: string, part: string): string {
  if (part.includes('&')) return part.replaceAll('&', one)
  return part.startsWith(':') ? one + part : `${one} ${part}`
}

/** The selector a nested key makes inside `parent`, with `&` standing for the parent. */
export function resolveSelector(parent: string, key: string): string {
  // With no comma there is one part on each side: what the split would give, without the lists.
  if (!parent.includes(',') && !key.includes(',')) return joinSelector(parent.trim(), key.trim())
  const parents = splitSelectors(parent)
  return splitSelectors(key)
    .flatMap((part) => parents.map((one) => joinSelector(one, part)))
    .join(',')
}

/** `selector`, a list or one, with `text` in front of each of its parts. */
export function prefixSelector(selector: string, text: string): string {
  return splitSelectors(selector)
    .map((part) => text + part)
    .join(',')
}

/** `selector`, a list or one, with `text` at the end of each of its parts. */
export function suffixSelector(selector: string, text: string): string {
  return splitSelectors(selector)
    .map((part) => part + text)
    .join(',')
}

/** Where the pseudo-element of `part` starts (its `::` outside parentheses and brackets), or its end when it has none. */
function findPseudoElement(part: string): number {
  let depth = 0
  for (let index = 0; index < part.length - 1; index++) {
    const char = part[index]
    if (char === '(' || char === '[') depth++
    else if (char === ')' || char === ']') depth--
    else if (depth === 0 && char === ':' && part[index + 1] === ':') return index
  }
  return part.length
}

/**
 * `selector`, a list or one, with the condition `condition` (`:dir(rtl)`) added to the element that each of
 * its parts selects: at its end, or in front of its pseudo-element (`.a::before` is `.a:dir(rtl)::before`).
 */
export function conditionSelector(selector: string, condition: string): string {
  return splitSelectors(selector)
    .map((part) => {
      const at = findPseudoElement(part)
      return part.slice(0, at) + condition + part.slice(at)
    })
    .join(',')
}
