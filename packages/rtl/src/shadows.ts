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
 * The index, among the words of one shadow (`inset` left out), of the `var()` that is its colour, or -1.
 * With a colour word written, every `var()` is a length. With none, a `var()` at the end is the colour
 * when two lengths remain without it (`var(--w) 0 0 var(--c)`: the usual place of the colour), else a
 * `var()` at the start is (`var(--c) 2px 2px`); with fewer, none is.
 */
function colorIndex(words: string[], parts: number[]): number {
  const lengths = parts.filter((index) => isLength(words[index]) || isVar(words[index])).length
  if (parts.length > lengths || lengths < 3) return -1
  // The last word first, then the first: the first of them that is a `var()`.
  return [...parts.slice(-1), parts[0]].find((index) => isVar(words[index])) ?? -1
}

/**
 * The index, among the words of one shadow, of its horizontal offset: the first number, math function or
 * `var()` that is not the colour, or -1. A `var()` may hold a length or a colour, so the shadow needs two
 * lengths at least besides its colour (a lone `var(--elevation)` stays whole); which `var()` is the colour
 * is `colorIndex`.
 */
function offsetIndex(words: string[], group: number[]): number {
  const parts = group.filter((index) => words[index].toLowerCase() !== 'inset')
  const color = colorIndex(words, parts)
  const lengths = parts.filter(
    (index) => index !== color && (isLength(words[index]) || isVar(words[index]))
  )
  return lengths.length >= 2 ? lengths[0] : -1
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
