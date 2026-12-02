import { joinWords, mapWords, negateLength, splitWords } from './values'

/** The functions of `transform` whose first argument is the horizontal translation. */
const TRANSLATIONS = new Set(['translatex', 'translate', 'translate3d'])

/** The function `word` (`translateX(...)`, `translate(...)`, `translate3d(...)`) with its first argument, the horizontal one, of the other sign. */
function flipFirstArgument(word: string, open: number): string {
  const inner = splitWords(word.slice(open + 1, -1))
  if (inner.words.length === 0) return word
  inner.words[0] = negateLength(inner.words[0])
  return `${word.slice(0, open + 1)}${joinWords(inner)})`
}

/**
 * The `transform` value `value` for the other side: the argument of each `translateX()` and the first
 * argument of each `translate()` and `translate3d()` take the other sign. The other functions stay as they
 * are.
 */
export function flipTranslate(value: string): string {
  return mapWords(value, (word) => {
    const open = word.indexOf('(')
    const name = word.slice(0, Math.max(open, 0)).toLowerCase()
    return TRANSLATIONS.has(name) && word.endsWith(')') ? flipFirstArgument(word, open) : word
  })
}

/** The keywords that the `translate` property takes in place of its values. */
const KEYWORDS = new Set(['none', 'inherit', 'initial', 'unset', 'revert', 'revert-layer'])

/**
 * The value of the `translate` property for the other side: its first value, the horizontal one, takes the
 * other sign (`none` and the CSS-wide keywords stay).
 */
export function flipTranslateProperty(value: string): string {
  return mapWords(value, (word, index) =>
    index === 0 && !KEYWORDS.has(word) ? negateLength(word) : word
  )
}
