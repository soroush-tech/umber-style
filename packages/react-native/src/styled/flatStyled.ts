import type { ElementType } from 'react'
import { composeMapProps } from '@umber-style/core/internal'
import { readPlatformElements, type NativeStyleInput } from '../native'
import type { StyledOptions } from '../types'

/** A component that is not a tag name: what `styled` takes on React Native. */
type NativeComponent = Exclude<ElementType, string>

/** What a styled component was made of: the component it renders, its styles in order, and its options. */
export interface StyledParts {
  base: NativeComponent
  styles: NativeStyleInput[]
  options: StyledOptions
}

/** The parts of each styled component (and of the stand-in of a default one), by the component. */
const registry = new WeakMap<object, StyledParts>()

/** Remembers that `component` is made of `parts`, so that `styled(component)` flattens over it. */
export function registerStyled<C extends object>(component: C, parts: StyledParts): C {
  registry.set(component, parts)
  return component
}

/**
 * What `styled(tag, options)` starts from: when `tag` is a styled component, its base and its styles (the
 * new ones come after them), the filter of the options, else the inner one's, the `mapProps` of the
 * options first, then the inner one's, and the `name` of the options, else the inner one's. Otherwise the
 * tag, no styles and the options as given.
 */
export function flattenStyled(tag: NativeComponent, options: StyledOptions): StyledParts {
  const inner = registry.get(tag)
  if (inner === undefined) return { base: tag, styles: [], options }
  return {
    base: inner.base,
    styles: inner.styles,
    options: {
      ...options,
      name: options.name ?? inner.options.name,
      shouldForwardProp: options.shouldForwardProp ?? inner.options.shouldForwardProp,
      mapProps: composeMapProps(
        options.mapProps as ((props: never) => object) | undefined,
        inner.options.mapProps as ((props: never) => object) | undefined
      ),
    },
  }
}

let platformElements: Set<unknown> | undefined

/** Whether `component` is one of the platform's built-in components (the set `@umber-style/is-prop-valid/react-native` covers). */
export function isPlatformElement(component: unknown): boolean {
  platformElements ??= new Set(readPlatformElements())
  return platformElements.has(component)
}

/** Whether `as` replaces `base`: a built-in component of the platform, or a base whose filter rejects `as`. */
export function isReplaced(
  base: NativeComponent,
  filter: ((prop: string) => boolean) | undefined
): boolean {
  return isPlatformElement(base) || (filter !== undefined && !filter('as'))
}

/** Throws the `TypeError` of an `as` that is a tag name where `as` replaces the base: React Native takes a component. */
export function assertNativeAs(as: unknown, name: string | undefined): void {
  if (typeof as === 'string') {
    throw new TypeError(
      `${name ?? 'styled()'}: "as" needs a component on React Native, not the tag "${as}".`
    )
  }
}
