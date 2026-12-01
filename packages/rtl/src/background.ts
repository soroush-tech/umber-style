import { joinWords, splitWords } from './values'

/** Whether `text` is a number as CSS writes one: digits, a sign, a decimal point. */
function isNumber(text: string): boolean {
  return text !== '' && text.trim() === text && Number.isFinite(Number(text))
}

/** The percentage `word` measured from the other side (`20%` is `80%`, with as many decimals), or `word` when it is none. */
function flipPercentage(word: string): string {
  const number = word.slice(0, -1)
  if (!word.endsWith('%') || !isNumber(number)) return word
  const point = number.indexOf('.')
  const decimals = point === -1 ? 0 : number.length - point - 1
  return `${(100 - Number(number)).toFixed(decimals)}%`
}

/** `word` for the other side when it is `left` or `right`. */
function swapSide(word: string): string {
  if (word === 'left') return 'right'
  return word === 'right' ? 'left' : word
}

/**
 * The `background-position` or `background-position-x` value `value` for the other side, each layer of
 * the list on its own: `left` and `right` swap, and in a layer of one or two words the first word, when it
 * is a percentage, is measured from the other side. In a layer of three or four words each offset belongs
 * to the keyword before it, so swapping the keyword is enough. A percentage inside a function (`calc()`)
 * is not read.
 */
export function flipBackgroundPosition(value: string): string {
  const { words, gaps } = splitWords(value)
  const count = words.at(-1) === '!important' ? words.length - 1 : words.length
  const flipped = words.map(swapSide)
  let start = 0
  for (let end = 1; end <= count; end++) {
    // A layer ends before a comma, or at the end of the value.
    if (end < count && !gaps[end].includes(',')) continue
    if (end - start <= 2) flipped[start] = flipPercentage(flipped[start])
    start = end
  }
  return joinWords({ words: flipped, gaps })
}
