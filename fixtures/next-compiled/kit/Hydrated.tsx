'use client'

import { useEffect } from 'react'

/** Marks the page once it has hydrated, for the tests to wait for. */
export function Hydrated() {
  useEffect(() => {
    window.marks = [...(window.marks ?? []), 'app']
  }, [])
  return null
}
