/**
 * The statics that a wrapper does not take from the component it wraps: those React reads (a wrapper has
 * its own, and the wrapped component keeps its `defaultProps` and the rest when it renders), those of a
 * function, and those of a component made by `memo` or `forwardRef`.
 */
const OWN_STATICS = new Set<PropertyKey>([
  '$$typeof',
  'arguments',
  'caller',
  'childContextTypes',
  'compare',
  'contextType',
  'contextTypes',
  'defaultProps',
  'displayName',
  'getDefaultProps',
  'getDerivedStateFromError',
  'getDerivedStateFromProps',
  'length',
  'mixins',
  'name',
  'propTypes',
  'prototype',
  'render',
  'type',
])

/**
 * The statics of `OWN_STATICS` that the component types of React declare: the type of a wrapper leaves
 * them out of the component it wraps (`WrappedComponent` of a binding).
 */
export type WrapperOwnStatics =
  | 'childContextTypes'
  | 'contextType'
  | 'contextTypes'
  | 'defaultProps'
  | 'displayName'
  | 'getDerivedStateFromError'
  | 'getDerivedStateFromProps'
  | 'propTypes'
  | 'prototype'

/**
 * The props `P` of a component, with the prop `Name` replaced by `Value` where it does not take `Value`:
 * a component is one that `withTheme` or `withStyle` takes when its props are these, so a component whose
 * `theme` (or `styles`) is of another type is a type error.
 */
export type PropsTaking<P, Name extends string, Value> = {
  [K in keyof P]: K extends Name ? (Value extends P[K] ? P[K] : Value) : P[K]
}

/** What `createComponentWrappers` builds the wrappers over: the functions of one style and of React. */
export interface ComponentWrapperOptions {
  /** The `useTheme` of the style, called in the render of a wrapper. */
  useTheme: () => unknown
  /** The `useStyle` of the style, called with the sheet given to `withStyle` in the render of a wrapper. */
  useStyle: (sheet: never) => unknown
  /** The `createElement` of React, which renders the wrapped component. */
  createElement: (component: never, props: object) => unknown
}

/**
 * A component that renders `component` with every prop it is given (`ref` too, a prop in React 19) and
 * `name` set to what `useValue` returns, called in its own render. It has the statics of `component`
 * that are not React's, and the display name `label(Name)`.
 */
function wrapComponent(
  createElement: ComponentWrapperOptions['createElement'],
  component: object,
  label: string,
  name: string,
  useValue: () => unknown
) {
  function Wrapped(props: object) {
    return createElement(component as never, { ...props, [name]: useValue() })
  }
  for (const key of Reflect.ownKeys(component)) {
    if (OWN_STATICS.has(key)) continue
    const descriptor = Object.getOwnPropertyDescriptor(component, key) as PropertyDescriptor
    Object.defineProperty(Wrapped, key, descriptor)
  }
  // A function or a class has a name; the object that `memo` or `forwardRef` makes may have neither.
  const { displayName, name: componentName } = component as { displayName?: string; name?: string }
  Wrapped.displayName = `${label}(${displayName || componentName || 'Component'})`
  return Wrapped
}

/**
 * Makes `withTheme` and `withStyle` over the `useTheme` and `useStyle` of one style, rendering with the
 * `createElement` it is given: the hooks of a client build, or the plain functions of the same names of
 * the server build, which this calls in the same place. Neither reads a context or calls a hook of its own.
 */
export function createComponentWrappers({
  useTheme,
  useStyle,
  createElement,
}: ComponentWrapperOptions) {
  return {
    withTheme: (component: object) =>
      wrapComponent(createElement, component, 'withTheme', 'theme', useTheme),
    withStyle: (sheet: object) => (component: object) => {
      const useSheetStyles = () => useStyle(sheet as never)
      return wrapComponent(createElement, component, 'withStyle', 'styles', useSheetStyles)
    },
  }
}
