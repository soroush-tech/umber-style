import { useCallback, useRef } from 'react'
import { useFrameCallback, useSharedValue, type FrameInfo } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'

/**
 * Records the times between frames on the UI thread. `record(duration)` gives the times of the next
 * `duration` milliseconds. The window is counted on the UI thread, so a busy JavaScript thread does not
 * change its length; it only delays the answer.
 */
export function useRecorder(): (duration: number) => Promise<number[]> {
  const remaining = useSharedValue(0)
  const samples = useSharedValue<number[]>([])
  const resolve = useRef<(intervals: number[]) => void>(() => {})

  const finish = useCallback((intervals: number[]) => resolve.current(intervals), [])

  const onFrame = useCallback(
    ({ timeSincePreviousFrame }: FrameInfo) => {
      'worklet'
      if (remaining.get() <= 0 || timeSincePreviousFrame === null) return
      samples.modify((list) => {
        'worklet'
        list.push(timeSincePreviousFrame)
        return list
      })
      remaining.set(remaining.get() - timeSincePreviousFrame)
      if (remaining.get() <= 0) scheduleOnRN(finish, samples.get().slice())
    },
    [remaining, samples, finish]
  )
  useFrameCallback(onFrame)

  return useCallback(
    (duration: number) =>
      new Promise<number[]>((done) => {
        resolve.current = done
        samples.set([])
        remaining.set(duration)
      }),
    [remaining, samples]
  )
}
