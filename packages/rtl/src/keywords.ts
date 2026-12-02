import { mapWords } from './values'

/** `value` with each word that is `first` written as `second`, and each that is `second` as `first`. */
export function swapKeywords(value: string, first: string, second: string): string {
  return mapWords(value, (word) => {
    if (word === first) return second
    return word === second ? first : word
  })
}
