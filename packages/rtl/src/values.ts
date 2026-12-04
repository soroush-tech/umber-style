/**
 * A value cut at its top level: the words, and the text around them, so that `gaps[0] + words[0] +
 * gaps[1] + ... + words[n - 1] + gaps[n]` is the value again.
 */
export interface SplitValue {
  /** The words: what is between two separators, a function or a quoted text whole. */
  words: string[]
  /** The text before each word and after the last one: white space, commas and slashes. One more than the words. */
  gaps: string[]
}

/** The characters that end a word outside parentheses and quotes. */
const SEPARATORS = ' \t\n\r\f,/'

/** Where a scan of a value is: the parentheses open, and the quote it is inside, if any. */
interface Scope {
  depth: number
  quote: string
}

/** Whether `char` ends a word: a separator that is outside parentheses and quotes. */
function isSeparatorAt(char: string, { depth, quote }: Scope): boolean {
  return depth === 0 && quote === '' && SEPARATORS.includes(char)
}

/** Moves `scope` over `char`: a quote opens or closes, a parenthesis opens or closes outside a quote. */
function moveScope(scope: Scope, char: string): void {
  if (scope.quote !== '') {
    if (char === scope.quote) scope.quote = ''
  } else if (char === '"' || char === "'") scope.quote = char
  else if (char === '(') scope.depth++
  else if (char === ')' && scope.depth > 0) scope.depth--
}

/** Cuts `value` into its words at white space, commas and slashes, outside parentheses and quotes. */
export function splitWords(value: string): SplitValue {
  const words: string[] = []
  const gaps: string[] = []
  const scope: Scope = { depth: 0, quote: '' }
  let wordStart = -1
  let gapStart = 0
  for (let index = 0; index < value.length; index++) {
    const char = value[index]
    if (isSeparatorAt(char, scope)) {
      if (wordStart !== -1) {
        words.push(value.slice(wordStart, index))
        gapStart = index
        wordStart = -1
      }
      continue
    }
    if (wordStart === -1) {
      gaps.push(value.slice(gapStart, index))
      wordStart = index
    }
    moveScope(scope, char)
  }
  if (wordStart === -1) gaps.push(value.slice(gapStart))
  else {
    words.push(value.slice(wordStart))
    gaps.push('')
  }
  return { words, gaps }
}

/** The value that `split` stands for: each word between its gaps. */
export function joinWords({ words, gaps }: SplitValue): string {
  let text = gaps[0]
  for (let index = 0; index < words.length; index++) text += words[index] + gaps[index + 1]
  return text
}

/** `value` with each word replaced by what `replace` returns for it, the text around the words kept. */
export function mapWords(value: string, replace: (word: string, index: number) => string): string {
  const split = splitWords(value)
  return joinWords({
    words: split.words.map((word, index) => replace(word, index)),
    gaps: split.gaps,
  })
}

/** Whether `char` is a digit or a decimal point: how a number starts after its sign. */
function isNumberStart(char: string | undefined): boolean {
  return char === '.' || (char !== undefined && char >= '0' && char <= '9')
}

/** The functions of CSS whose result is a number, a length or a percentage. */
const MATH_FUNCTIONS = new Set(['calc', 'min', 'max', 'clamp'])

/** Whether `word` is a number, with or without a unit, or a math function (`calc()`, `min()`, `max()`, `clamp()`). */
export function isLength(word: string): boolean {
  const [first, second] = word
  if (isNumberStart(first)) return true
  if ((first === '-' || first === '+') && isNumberStart(second)) return true
  const open = word.indexOf('(')
  return open > 0 && MATH_FUNCTIONS.has(word.slice(0, open).toLowerCase())
}

/** Whether `word` is a `var()`, with or without a fallback: a reference that may hold a length or a colour. */
export function isVar(word: string): boolean {
  return word.toLowerCase().startsWith('var(') && word.endsWith(')')
}

/**
 * The length `word` with the other sign: `4px` is `-4px`, `-4px` is `4px`, a zero stays as it is, and
 * anything else (a reference, a function) is multiplied by -1 in a `calc()`.
 */
export function negateLength(word: string): string {
  const [first, second] = word
  if (first === '-' && isNumberStart(second)) return word.slice(1)
  if (first === '+' && isNumberStart(second)) return `-${word.slice(1)}`
  if (!isNumberStart(first)) return `calc(-1 * ${word})`
  return Number.parseFloat(word) === 0 ? word : `-${word}`
}
