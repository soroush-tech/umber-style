import { joinWords, splitWords } from './values'

/**
 * The value of a shorthand of the four sides (`margin`, `padding`, `border-width`, `border-color`,
 * `border-style`) for the other side: with four values (top, right, bottom, left), the second and the
 * fourth swap places. One, two or three values name the left side as the right one, and stay.
 */
export function flipFourValues(value: string): string {
  const { words, gaps } = splitWords(value)
  const count = words.at(-1) === '!important' ? words.length - 1 : words.length
  if (count !== 4) return value
  const [top, right, bottom, left] = words
  return joinWords({ words: [top, left, bottom, right, ...words.slice(4)], gaps })
}
