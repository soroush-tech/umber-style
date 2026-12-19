import { h, normalizeClass, type Component } from 'vue'
import { type Cache, type Engine } from '@umber-style/core'
import {
  addTarget,
  attachLiveNames,
  flattenStyle,
  forwardProps,
  type LiveElement,
  prepareStyled,
  readLiveNames,
  readStyleArguments,
  rootLiveNames,
  withTagShorthands,
} from '@umber-style/core/internal'
import { injectCache } from './CacheProvider'
import type { Styled, StyledComponent, StyledOptions, StyledStatics } from './types'

/** No names: the live values that an element reads, when it reads none. */
const NO_NAMES: readonly string[] = []

/** What an element holds: the function that lets go of its class, and the one that detaches it from its live values. */
interface Holds {
  release: (() => void) | undefined
  detach: () => void
}

/** What each element (or component instance) holds. */
const holds = new WeakMap<object, Holds>()

/**
 * The function ref that makes the element hold the class of `hold`, and attaches it to the live values
 * of `names` (the variables it reads). Vue calls the ref of each render with the element when it patches
 * it, and the last one with null when the element is unmounted or no longer has a ref: the element then
 * holds the new class first and lets the old one go, or lets its class go; it is detached from the old
 * values before it is attached to the new, so that a value in both keeps its variable. A functional
 * component has no lifecycle of its own; the ref is the element's.
 */
function createElementRef(hold: (() => () => void) | undefined, names: readonly string[]) {
  let element: object | undefined
  return (value: unknown) => {
    if (value) {
      element = value as object
      const previous = holds.get(element)
      previous?.detach()
      holds.set(element, {
        release: hold?.(),
        detach: attachLiveNames(names, element as LiveElement),
      })
      previous?.release?.()
    } else {
      const current = holds.get(element as object) as Holds
      current.detach()
      current.release?.()
      holds.delete(element as object)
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
          // In the browser, an element that reads live values is written the variable of each, on itself.
          const read =
            typeof document === 'undefined' ? NO_NAMES : readLiveNames(local.cache, className)
          // A component may not hand its element on: its values keep their rule on :root in step.
          if (typeof element !== 'string') rootLiveNames(read)
          const names = typeof element === 'string' ? read : NO_NAMES
          if (held?.hold || names.length > 0) forwarded.ref = createElementRef(held?.hold, names)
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
