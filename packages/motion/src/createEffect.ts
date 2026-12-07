import { cancelFrame, frame } from './frame'
import { registerCleanup } from './scope'

/** What an effect reads a value from: the part of a `StyleValue` it needs. */
export interface EffectSource {
  /** The value now. */
  get(): number | string
  /** Calls `listener` after each change; returns what stops it. */
  on(event: 'change', listener: () => void): () => void
}

/** What an effect takes for a key: a value to follow, or a number or text to write once. */
export type EffectInput = number | string | EffectSource

/** What writes one key of a target: it is called in the `render` step with the current value. */
export type EffectWriter<Target> = (target: Target, key: string, value: number | string) => void

/** An effect: given a target and the inputs by key, it writes them and returns what stops it. */
export type Effect<Target> = (
  target: Target,
  inputs: Readonly<Record<string, EffectInput>>
) => () => void

/**
 * Makes an effect from `writer`. The effect writes every key once in the `render` step of the next
 * frame, then writes a key again, in the `render` step of the frame after a change, whenever its value
 * changed: any number of changes in a frame is one write of that key. A number or text is written once.
 * It returns a cleanup that stops listening and cancels a write that waits; where there are no frames (a
 * server) nothing is written.
 */
export function createEffect<Target>(writer: EffectWriter<Target>): Effect<Target> {
  return (target, inputs) => {
    const dirty = new Set(Object.keys(inputs))
    const stops: (() => void)[] = []
    let scheduled: (() => void) | undefined
    let isStopped = false
    const queue = () => {
      if (scheduled !== undefined) return
      // A function of its own for each write: one asked for after this frame's write ran is still run in the frame.
      const run = () => {
        scheduled = undefined
        for (const key of dirty) {
          const input = inputs[key]
          writer(target, key, typeof input === 'object' ? input.get() : input)
        }
        dirty.clear()
      }
      scheduled = run
      frame.render(run, false, true)
    }
    for (const [key, input] of Object.entries(inputs)) {
      if (typeof input !== 'object') continue
      stops.push(
        input.on('change', () => {
          dirty.add(key)
          queue()
        })
      )
    }
    queue()
    return registerCleanup(() => {
      if (isStopped) return
      isStopped = true
      for (const stop of stops) stop()
      if (scheduled !== undefined) cancelFrame(scheduled)
      scheduled = undefined
    })
  }
}
