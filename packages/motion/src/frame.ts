/** What a frame function is told when its frame runs: the time of the frame and the time since the one before, in milliseconds. */
export interface FrameData {
  /** The time of this frame, as `requestAnimationFrame` reports it. */
  timestamp: number
  /** The milliseconds since the frame before, never more than `MAX_FRAME_DELTA`. */
  delta: number
}

/** A function the loop runs in one of its steps. */
export type FrameFunction = (data: Readonly<FrameData>) => void

/** The longest delta a frame reports, in milliseconds: a tab that was in the background does not make a jump. */
export const MAX_FRAME_DELTA = 40

/** The delta of the first frame after the loop was idle: there is no frame before it, so one at 60 Hz is assumed. */
const FIRST_FRAME_DELTA = 1000 / 60

/** Where frames and the time come from: the page's `requestAnimationFrame`, or a manual clock. */
interface FrameSource {
  /** Asks for one callback at the next frame; none where there is no `requestAnimationFrame` (a server). */
  readonly request: ((callback: (timestamp: number) => void) => void) | undefined
  readonly now: () => number
}

/** One step of the loop: what it runs this frame, what it runs the next, and what it runs every frame. */
interface Step {
  current: Set<FrameFunction>
  next: Set<FrameFunction>
  readonly keepAlive: Set<FrameFunction>
  /** Whether the step has run all it had this frame, so a function asked for "this frame" now waits for the next. */
  isDone: boolean
}

const STEP_NAMES = ['read', 'update', 'render'] as const

const pageSource: FrameSource = {
  request: (callback) => requestAnimationFrame(callback),
  now: () => performance.now(),
}

const noFrameSource: FrameSource = { request: undefined, now: () => performance.now() }

const steps = STEP_NAMES.map((): Step => ({
  current: new Set(),
  next: new Set(),
  keepAlive: new Set(),
  isDone: true,
}))

/** The time and the delta of the frame that runs, or of the last one that ran. */
export const frameData: Readonly<FrameData> = { timestamp: 0, delta: 0 }
const writableData = frameData as FrameData

let manualSource: FrameSource | undefined
let isRequested = false
let isRunning = false
let requestToken = 0
let previousTimestamp: number | undefined
let cachedNow: number | undefined

/** The source in use now: a manual clock, else the page's, else the one of a server. Read at each use, so no global is touched at load. */
function readSource(): FrameSource {
  if (manualSource !== undefined) return manualSource
  return typeof requestAnimationFrame === 'function' ? pageSource : noFrameSource
}

/** Whether any step has something for the next frame. */
function hasNext(): boolean {
  return steps.some((step) => step.next.size > 0)
}

/** Asks the source for a frame, unless one is asked for already. */
function requestFrame(request: NonNullable<FrameSource['request']>): void {
  if (isRequested) return
  isRequested = true
  const token = requestToken
  request((timestamp) => {
    // A frame asked for before a manual clock took over (or let go) is not this loop's any more.
    if (token === requestToken) runFrame(timestamp)
  })
}

/** Runs the steps in order for the frame at `timestamp`, then asks for another if anything waits. */
function runFrame(timestamp: number): void {
  isRequested = false
  const delta =
    previousTimestamp === undefined
      ? FIRST_FRAME_DELTA
      : Math.min(Math.max(timestamp - previousTimestamp, 0), MAX_FRAME_DELTA)
  previousTimestamp = timestamp
  writableData.timestamp = timestamp
  writableData.delta = delta
  // What waited for this frame runs in it; what keeps itself alive is already waiting for the next.
  for (const step of steps) {
    step.current = step.next
    step.next = new Set(step.keepAlive)
    step.isDone = false
  }
  isRunning = true
  try {
    for (const step of steps) {
      for (const fn of step.current) fn(frameData)
      step.isDone = true
    }
  } finally {
    isRunning = false
    for (const step of steps) step.isDone = true
    const { request } = readSource()
    if (hasNext() && request !== undefined) requestFrame(request)
    else previousTimestamp = undefined
  }
}

/** Puts `fn` in the step `index` and asks for a frame. Where there is no `requestAnimationFrame` it does nothing. */
function schedule(
  index: number,
  fn: FrameFunction,
  isKeptAlive: boolean,
  isImmediate: boolean
): FrameFunction {
  const { request } = readSource()
  if (request === undefined) return fn
  const step = steps[index]
  if (isKeptAlive) step.keepAlive.add(fn)
  if (isImmediate && isRunning && !step.isDone) step.current.add(fn)
  else step.next.add(fn)
  requestFrame(request)
  return fn
}

/** Makes the function of a step: `(fn, isKeptAlive?, isImmediate?)`, which returns `fn`. */
function createStep(index: number) {
  return (fn: FrameFunction, isKeptAlive = false, isImmediate = false): FrameFunction =>
    schedule(index, fn, isKeptAlive, isImmediate)
}

/**
 * The one loop that JavaScript-driven motion shares. Each function puts a function in its step, to run at
 * the next frame (once, or every frame with `isKeptAlive`), and returns it, so it can be given to
 * `cancelFrame`. In a frame the steps run in the order `read`, `update`, `render`: measure first, write
 * last. A function asked for while a frame runs waits for the next frame, unless `isImmediate` is true and
 * its step has not finished: then it runs in this one. Nothing runs where there is no `requestAnimationFrame`.
 */
export const frame = {
  /** The step for reading the page (measuring), before anything is written. */
  read: createStep(0),
  /** The step for working out the next values. */
  update: createStep(1),
  /** The step for writing values to the page. */
  render: createStep(2),
}

/** Takes `fn` out of every step, whether it was kept alive or waits for one frame. */
export function cancelFrame(fn: FrameFunction): void {
  for (const step of steps) {
    step.keepAlive.delete(fn)
    step.next.delete(fn)
    step.current.delete(fn)
  }
}

/** Where the time comes from for `time.now()`: the clock of the page, or a manual one. */
export const time = {
  /**
   * The time in milliseconds. While a frame runs it is the timestamp of that frame; otherwise it is one
   * reading of the clock, held until the microtask queue clears, so code that runs in one go sees one time.
   */
  now(): number {
    if (isRunning) return frameData.timestamp
    if (cachedNow === undefined) {
      cachedNow = readSource().now()
      queueMicrotask(() => {
        cachedNow = undefined
      })
    }
    return cachedNow
  },
}

/** Forgets everything the loop holds, as it is before the first use. */
function resetLoop(): void {
  for (const step of steps) {
    step.current = new Set()
    step.next = new Set()
    step.keepAlive.clear()
    step.isDone = true
  }
  requestToken++
  isRequested = false
  isRunning = false
  previousTimestamp = undefined
  cachedNow = undefined
  writableData.timestamp = 0
  writableData.delta = 0
}

/** A clock that only moves when told to, which stands in for the page's frames and time. */
export interface ManualClock {
  /** Moves the clock on by `milliseconds`, and runs the frame that was asked for, if any, at the new time. */
  advance(milliseconds: number): void
  /** Gives the page's frames and time back, and forgets what the loop held. */
  stop(): void
}

/**
 * Takes over the loop with a clock that starts at 0 and moves only with `advance`: no real frame is
 * asked for, so a test drives each frame by hand. It starts the loop from nothing, as `stop` leaves it.
 */
export function startManualClock(): ManualClock {
  let now = 0
  let pending: ((timestamp: number) => void) | undefined
  resetLoop()
  manualSource = {
    request: (callback) => {
      pending = callback
    },
    now: () => now,
  }
  return {
    advance(milliseconds) {
      now += milliseconds
      cachedNow = undefined
      const callback = pending
      pending = undefined
      callback?.(now)
    },
    stop() {
      manualSource = undefined
      resetLoop()
    },
  }
}

/** Whether anything would run a scheduled function: the page's `requestAnimationFrame` or a manual clock. False on a server. */
export function hasFrames(): boolean {
  return readSource().request !== undefined
}
