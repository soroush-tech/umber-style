import { TRACK } from './cases'

export interface Measured {
  count: number
  wrong: string[]
}

/** The left edge in `track` that a word of `width` has on the side its text is on. */
function readText(track: Element, width: number): number {
  const word = track.querySelector('.word')
  if (word === null) return Number.NaN
  if (word instanceof HTMLInputElement) {
    // No range reads the text of an input: its computed side is taken.
    const { textAlign, direction } = getComputedStyle(word)
    const isLeft = textAlign === 'start' ? direction === 'ltr' : textAlign === 'left'
    return isLeft ? 0 : TRACK - width
  }
  const range = document.createRange()
  range.selectNodeContents(word)
  const text = range.getBoundingClientRect()
  const { left, right } = track.getBoundingClientRect()
  const [before, after] = [text.left - left, right - text.right]
  if (Math.abs(before - after) < 2) return (TRACK - width) / 2
  if (before < 2) return 0
  return after < 2 ? TRACK - width : before
}

/** Compares every shape on the page with its ring, and marks the title of each that is wrong. */
export function measure(): Measured {
  const wrong: string[] = []
  const tests = document.querySelectorAll<HTMLElement>('[data-test]')
  for (const test of tests) {
    const { test: title, kind } = test.dataset
    const [left, width] = [Number(test.dataset.left), Number(test.dataset.width)]
    const track = test.querySelector('.track') as HTMLElement
    const shape = track.querySelector('[data-shape]')?.getBoundingClientRect()
    const from = track.getBoundingClientRect().left
    const got = kind === 'text' ? readText(track, width) : (shape?.left ?? Number.NaN) - from
    const isSized = kind === 'text' || Math.abs((shape?.width ?? 0) - width) < 1.5
    const isRight = isSized && Math.abs(got - left) < 1.5
    test.classList.toggle('miss', !isRight)
    if (!isRight) wrong.push(`${title}: expected ${left}, got ${got}`)
  }
  return { count: tests.length, wrong }
}
