import { cancelFrame, frame, time, type FrameData } from './frame'
import { registerCleanup } from './scope'

/**
 * Runs `fn` once, in the `update` step of the first frame at least `milliseconds` after the call, and
 * returns what cancels it. It counts on the frame loop's time, so a manual clock drives it and a tab in
 * the background does not run it early. Where there are no frames (a server) it never runs.
 */
export function delay(fn: () => void, milliseconds: number): () => void {
  const startedAt = time.now()
  const check = ({ timestamp }: Readonly<FrameData>) => {
    if (timestamp - startedAt < milliseconds) return
    cancelFrame(check)
    fn()
  }
  frame.update(check, true)
  return registerCleanup(() => cancelFrame(check))
}
