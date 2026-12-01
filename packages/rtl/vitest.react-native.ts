import { createElement, type ReactNode } from 'react'

// A stand-in for the platform in the tests: a `View` that renders a `div` with its style as data, and a
// `StyleSheet` whose `create` gives its input back.

/** The stand-in of `View`: its style is written as JSON in `data-style`, for a test to read. */
export function View({ style, children }: { style?: unknown; children?: ReactNode }) {
  return createElement('div', { 'data-view': '', 'data-style': JSON.stringify(style) }, children)
}

export const StyleSheet = {
  create: <T>(styles: T): T => styles,
}
