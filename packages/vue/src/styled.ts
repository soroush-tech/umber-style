import { h, normalizeClass, type Component } from 'vue'
import { type Cache, type Engine } from '@umber-style/core'
import {
  addTarget,
  flattenStyle,
  forwardProps,
  prepareStyled,
  readStyleArguments,
  withTagShorthands,
} from '@umber-style/core/internal'
import { injectCache } from './CacheProvider'
import type { Styled, StyledComponent, StyledOptions, StyledStatics } from './types'

/** The function that lets go of the class that each element (or component instance) holds. */
const releases = new WeakMap<object, () => void>()

/**
 * The function ref that makes the element hold the class of `hold`. Vue calls the ref of each render
 * with the element when it patches it, and the last one with null when the element is unmounted or no
 * longer has a ref: the element then holds the new class first and lets the old one go, or lets its
 * class go. A functional component has no lifecycle of its own; the ref is the element's.
 */
function createHoldRef(hold: () => () => void) {
  let element: object | undefined
  return (value: unknown) => {
    if (value) {
      element = value as object
      const previous = releases.get(element)
      releases.set(element, hold())
      previous?.()
    } else {
      releases.get(element as object)?.()
      releases.delete(element as object)
    }
  }
}

/**
 * Makes `styled` over an engine: a functional component that renders the tag with one class. A
 * function style gets the view of the theme of the nearest provider, which `useThemeView` reads. In the
 * browser, an element given a plain object in `style` holds the class that the object made, so that the
 * class is removed when no element uses it. Under a `CacheProvider` the class is made by the engine over
 * the cache it gives, and written there.
 */
export function createStyled<T>(engine: Engine<T>, useThemeView: (cache?: Cache) => T): Styled<T> {
  const styled =
    (tag: string | Component, options: StyledOptions = {}) =>
    (...args: unknown[]) => {
      // Called with styles, or as a tag: a template is one style.
      const styles = readStyleArguments(args)
      const { baseTag, shouldForward, target, mapProps, readStyler, statics } = prepareStyled(
        engine,
        tag,
        options,
        styles
      )
      // `as` replaces a string tag. A component is replaced only by a filter that keeps `as` off;
      // otherwise it is always rendered, and is given `as`. The same rule as the React binding.
      const isReplaced =
        typeof baseTag === 'string' || (shouldForward !== undefined && !shouldForward('as'))

      const Styled: StyledComponent = Object.assign(
        (
          _props: Record<string, unknown>,
          { attrs: given, slots }: Pick<Parameters<StyledComponent>[1], 'attrs' | 'slots'>
        ) => {
          // What the component received, mapped first; everything after reads the mapped attributes.
          const attrs =
            mapProps === undefined
              ? given
              : (mapProps as (attrs: Record<string, unknown>) => Record<string, unknown>)(given)
          const cache = injectCache()
          const local = cache === undefined ? engine : engine.withCache(cache)
          const own = readStyler(local)
          // An entry that Vue merged into an object is found by its name: in the cache of the
          // provider, else in the engine's, where an entry made at module scope is.
          const findEntry =
            local === engine
              ? engine.cache.findEntry
              : (name: string) => local.cache.findEntry(name) ?? engine.cache.findEntry(name)
          // Everything in the style attribute, entries and plain objects, joins the one class, after
          // the styles. No style attribute is ever rendered; a string is an error.
          // A handle of a sheet is resolved with the theme of the component (`useStyle` in this render).
          const extra = [
            ...flattenStyle(attrs.style, findEntry, local.cache),
            normalizeClass(attrs.class),
          ]
          const theme = own.isDynamic ? useThemeView(cache) : undefined
          // Only the browser lets a class go; a server render keeps every class.
          const held =
            typeof document !== 'undefined' && attrs.style
              ? own.getHeldClass(attrs, extra, theme)
              : undefined
          const className = addTarget(
            held ? held.className : own.getClassName(attrs, extra, theme),
            target
          )
          const element = isReplaced
            ? ((attrs.as as string | Component | undefined) ?? baseTag)
            : baseTag

          const forwarded = forwardProps(attrs, shouldForward, isReplaced, 'class')
          forwarded.class = className || undefined
          if (held?.hold) forwarded.ref = createHoldRef(held.hold)
          return h(element, forwarded, slots)
        },
        statics satisfies StyledStatics
      )
      // The attributes are forwarded here, so Vue must not put them on the root a second time.
      Styled.inheritAttrs = false
      return Styled
    }
  return withTagShorthands(styled) as unknown as Styled<T>
}
