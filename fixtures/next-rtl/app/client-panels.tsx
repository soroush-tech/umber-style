'use client'

import { styled } from '@umber-style/react'
import { useEffect } from 'react'

declare global {
  interface Window {
    /** How many times each client box rendered, by its test id: a switch of direction renders none. */
    rtlRenders?: Record<string, number>
  }
}

// A styled client component, placed as the server box is.
const ClientBox = styled('div', { name: 'ClientBox' })({
  position: 'absolute',
  left: 10,
  top: 5,
  width: 50,
  height: 20,
  marginLeft: 7,
  borderLeftWidth: 3,
  borderLeftStyle: 'solid',
})

/** The client box, for the test id `id`. */
export function ClientPanel({ id }: { id: string }) {
  if (typeof window !== 'undefined') {
    window.rtlRenders ??= {}
    window.rtlRenders[id] = (window.rtlRenders[id] ?? 0) + 1
  }
  return <ClientBox data-testid={id} />
}

/** The switch of the page: the app writes the other direction on `<html>`, as an app does when its language changes. */
export function DirectionSwitch() {
  return (
    <button
      type="button"
      data-testid="direction-switch"
      onClick={() => {
        const html = document.documentElement
        html.dir = html.dir === 'rtl' ? 'ltr' : 'rtl'
      }}
    >
      switch
    </button>
  )
}

/** Marks the document once the app has hydrated, for the tests to wait on. */
export function Hydrated() {
  useEffect(() => {
    document.documentElement.dataset.hydrated = 'true'
  }, [])
  return null
}
