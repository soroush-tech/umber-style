import { isLength, joinWords, negateLength, splitWords } from './values'

/**
 * The `box-shadow` or `text-shadow` value `value` for the other side: in each shadow of the list, the first
 * length, its horizontal offset, takes the other sign. A shadow whose offsets are no numbers or math
 * functions (a bare `var()`) is left as it is.
 */
export function flipShadow(value: string): string {
  const { words, gaps } = splitWords(value)
  let isFlipped = false
  const flipped = words.map((word, index) => {
    // A comma before the word starts the next shadow.
    if (gaps[index].includes(',')) isFlipped = false
    if (isFlipped || !isLength(word)) return word
    isFlipped = true
    return negateLength(word)
  })
  return joinWords({ words: flipped, gaps })
}
