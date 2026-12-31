import { useEffect, useState } from 'react'

/** A number that grows by one every `interval` milliseconds. */
export function useTick(interval: number): number {
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => setTick((value) => value + 1), interval)
    return () => clearInterval(timer)
  }, [interval])
  return tick
}
