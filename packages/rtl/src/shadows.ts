import { isLength, isVar, joinWords, negateLength, splitWords } from './values'

/** The indexes of the words of each shadow of a list: a comma before a word starts the next shadow. */
function groupShadows(words: string[], gaps: string[]): number[][] {
  const groups: number[][] = []
  let current: number[] = []
  for (let index = 0; index < words.length; index++) {
    if (index === 0 || gaps[index].includes(',')) {
      current = []
      groups.push(current)
    }
    current.push(index)
  }
  return groups
}

/**
 * The index, among the words of one shadow, of its horizontal offset: the first number, math function or
 * `var()` that is not the colour, or -1. A `var()` may hold a length or a colour, so it is read as a length
 * only when the shadow has two lengths at least (a lone `var(--elevation)` stays whole), and, with no
 * colour written and two numbers already, not at either end of the shadow, where the colour is.
 */
function offsetIndex(words: string[], group: number[]): number {
  const parts = group.filter((index) => words[index].toLowerCase() !== 'inset')
  const numbers = parts.filter((index) => isLength(words[index])).length
  const references = parts.filter((index) => isVar(words[index])).length
  const hasColor = parts.length > numbers + references
  const mayBeLength = numbers + references >= 2
  const mayBeColor = !hasColor && numbers >= 2
  return (
    parts.find((index, place) => {
      if (isLength(words[index])) return true
      const isEnd = place === 0 || place === parts.length - 1
      return isVar(words[index]) && mayBeLength && !(mayBeColor && isEnd)
    }) ?? -1
  )
}

/**
 * The `box-shadow` or `text-shadow` value `value` for the other side: in each shadow of the list, the first
 * length, its horizontal offset, takes the other sign. The offset may be a number, a math function or a
 * `var()` (with or without a fallback).
 */
export function flipShadow(value: string): string {
  const { words, gaps } = splitWords(value)
  const flipped = [...words]
  for (const group of groupShadows(words, gaps)) {
    const offset = offsetIndex(words, group)
    if (offset !== -1) flipped[offset] = negateLength(words[offset])
  }
  return joinWords({ words: flipped, gaps })
}
