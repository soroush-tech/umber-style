import { useEffect } from 'react'

let mounts = 0

/** Counts the mount of an item of a scenario. A recording reads how far the count moved. */
export function useMountCount(): void {
  useEffect(() => {
    mounts += 1
  }, [])
}

export function readMounts(): number {
  return mounts
}
