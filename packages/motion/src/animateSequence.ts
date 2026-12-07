import {
  checkAnimateOptions,
  createEndlessError,
  getEndTime,
  type AnimateControls,
  type SequenceAt,
  type SequenceOptions,
  type SequenceSegment,
} from './animateOptions'
import { animateTarget } from './animateTarget'

/** A segment worked out: where it starts and ends on the clock of the sequence. */
interface Placed {
  segment: SequenceSegment
  start: number
  end: number
}

const RELATIVE_PATTERN = /^[+-]\d+(?:\.\d+)?$/

/** Where `at` puts a segment, given the one before it (none for the first) and the labels so far. */
function resolveStart(
  at: SequenceAt | undefined,
  previous: Placed | undefined,
  labels: ReadonlyMap<string, number>
): number {
  const previousEnd = previous?.end ?? 0
  if (at === undefined) return previousEnd
  if (typeof at === 'number') return at
  if (at === '<') return previous?.start ?? 0
  if (RELATIVE_PATTERN.test(at)) return previousEnd + Number(at)
  const labelled = labels.get(at)
  if (labelled === undefined) {
    throw new TypeError(`animate(): unknown label "${at}" in a sequence.`)
  }
  return labelled
}

/** Places each segment of `items` on one clock; a string item is a label at the end of the segment before. */
function place(items: readonly (SequenceSegment | string)[], base: number): Placed[] {
  const labels = new Map<string, number>()
  const placed: Placed[] = []
  for (const item of items) {
    const previous = placed.at(-1)
    if (typeof item === 'string') {
      if (item === '' || item === '<' || RELATIVE_PATTERN.test(item) || labels.has(item)) {
        throw new TypeError(
          `animate(): "${item}" cannot be a label: it is empty, a position, or defined twice.`
        )
      }
      labels.set(item, previous?.end ?? 0)
      continue
    }
    if (!Array.isArray(item) || item.length !== 3) {
      throw new TypeError('animate(): a segment is [target, keyframes, options] or a label.')
    }
    const [, , options] = item
    checkAnimateOptions(options)
    const start = resolveStart(options.at, previous, labels) + base
    if (!Number.isFinite(start) || start < 0) {
      throw new RangeError('animate(): a segment must start at a finite time of 0 or more.')
    }
    placed.push({ segment: item, start, end: start + getEndTime(options) })
  }
  return placed
}

/**
 * Runs the segments of a sequence, each as a plain animation whose delay is where it starts (plus its
 * own delay), so what runs is what was declared. `at` is milliseconds from the start, `'+200'` or
 * `'-100'` from the end of the segment before, `'<'` with the start of the segment before, or the name
 * of a label (a string item defines one at the end of the segment before). With no `at` a segment starts
 * when the one before ends. Everything is checked before the first animation starts, and one that fails
 * to start stops the ones that did. The controls act on every segment; `finished` resolves when all have.
 */
export function animateSequence(
  items: readonly (SequenceSegment | string)[],
  { delay: base = 0 }: SequenceOptions = {}
): AnimateControls {
  const placed = place(items, base)
  const hasEndless = placed.some(({ end }) => !Number.isFinite(end))
  const children: AnimateControls[] = []
  try {
    for (const { segment, start } of placed) {
      const [target, to, { at: _at, ...options }] = segment
      children.push(animateTarget(target, to, { ...options, delay: start + (options.delay ?? 0) }))
    }
  } catch (error) {
    for (const child of children) child.stop()
    throw error
  }
  let speed = 1
  return {
    play: () => children.forEach((child) => child.play()),
    pause: () => children.forEach((child) => child.pause()),
    stop: () => children.forEach((child) => child.stop()),
    complete() {
      if (hasEndless) throw createEndlessError()
      children.forEach((child) => child.complete())
    },
    get time() {
      return Math.max(0, ...children.map((child) => child.time))
    },
    set time(next: number) {
      for (const child of children) child.time = next
    },
    get speed() {
      return speed
    },
    set speed(next: number) {
      for (const child of children) child.speed = next
      speed = next
    },
    finished: Promise.all(children.map((child) => child.finished)).then(() => undefined),
  }
}
