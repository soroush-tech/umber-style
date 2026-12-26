declare global {
  interface Window {
    /** What has hydrated so far, for the tests to wait for. */
    marks?: string[]
  }
}

/** Says that `name` has hydrated. */
export function mark(name: string): void {
  window.marks = [...(window.marks ?? []), name]
}
