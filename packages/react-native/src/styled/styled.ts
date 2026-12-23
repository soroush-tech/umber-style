import { createElement, type ElementType, type ReactNode, use } from 'react'
import { type StateName } from '@umber-style/core'
import { rejectThemedEntries, type Watch } from '@umber-style/core/internal'
import {
  guardTheme,
  readStyleOwner,
  type WindowState,
  warnAboutLateMotion,
  warnAboutUnheldState,
  readReducedMotion,
  readWindowState,
  useMediaKey,
} from '../window'
import {
  type InteractionState,
  type NativeCondition,
  createHeldHandlers,
  isHeldName,
  readInteraction,
  useHeldStates,
  type HeldName,
  type HeldStates,
} from '../state'
import {
  dropCovered,
  isEmStyle,
  markEms,
  type NativeStyleInput,
  type NativeStyleObject,
  platformPressable,
  platformStyleSheet,
} from '../native'
import {
  collectKeys,
  NO_KEYS,
  toNativeStyle,
  type NativeSettings,
  type StyleKeys,
} from './toNativeStyle'
import { createThemedStyle, hasThemedEntry } from '../theme'
import type { Motion, NativeDirection, NativePlugin, Styled, StyledOptions } from '../types'
import { applyPlugins, holdsHandledValue, useDirection } from './nativePlugins'
import { hasLiveValue, resolvePlainValues } from './liveStyle'
import { DirectionContext } from './DirectionContext'
import { assertNativeAs, flattenStyled, isReplaced, registerStyled } from './flatStyled'
import { createFunctionStyles } from './styleMemo'
import { createElementEms } from './elementEms'
import {
  extendScope,
  followPress,
  NO_SCOPE,
  provideScope,
  TextScopeContext,
  withScope,
} from './textScope'

import {
  addFound,
  isForwarded,
  isMovingStyle,
  joinItems,
  type Kind,
  type OwnStyle,
  type PlainRender,
  type PressState,
  pickProps,
  providesText,
  readsText,
  readComponentName,
  readStateFor,
  STATE_ORDER,
  type StateRender,
  type StyleResult,
  toEntries,
} from './styledParts'

/** Throws the `TypeError` of a tag name: `styled` on React Native takes a component. */
export function assertNativeTag(tag: ElementType): asserts tag is Exclude<ElementType, string> {
  if (typeof tag === 'string') {
    throw new TypeError(`styled needs a component on React Native, not the tag "${tag}".`)
  }
}

/**
 * Makes `styled` for React Native. Its object styles are registered with the platform StyleSheet
 * once, when the component is made; its function styles are computed with the real theme, which
 * `useTheme` reads, on each render. A style with a `when()` or `whenScheme()` key is resolved on each
 * render against the nearest provider, which `useCondition` reads; it is not registered. An object style
 * with media query keys and no condition key is resolved and registered once for each set of matching
 * queries. A component renders again when the set of its matching queries changes (or the system color
 * scheme, for a `whenScheme()` key that no provider decides); one without function styles, condition
 * keys or media keys reads no context and subscribes to nothing. A `rem` length is `remBase` times its
 * number. The development warnings name the component: its `name` option, else the wrapped component's.
 *
 * A style with a `state()` key is resolved on each render too, against what the component is doing: a
 * `Pressable` that names `pressed` gets `style` as a function of its `{ pressed }`, so that it renders
 * again on a press; `disabled` follows the props; `hovered` and `focused` are kept from the component's
 * events when its object styles name them, and follow the props of those names otherwise.
 *
 * With `motion` (the `animated` option), a component whose styles have an animation or transition key
 * renders the animated form of its component that `motion` makes, and its styles keep those keys,
 * translated. Whether it animates is known from its object styles when it is made, or from a function
 * style the first time one returns such a key; from then on the component stays animated. A component
 * that animates renders again when the system's reduced motion changes, and is given `motion.reduce` of
 * its styles while it is on; one whose object styles name `pressed` keeps the press as state, so that
 * its `style` stays a list the library reads.
 *
 * With `plugins` (the ones of `configure({ plugins })` that have `native`), each component reads the
 * direction (`DirectionContext`) in each render and passes each style it resolves through their `native`
 * (`nativePlugins.ts`); the `style` prop is not transformed. Without plugins nothing of this runs, unless a style
 * holds a `dir()` or `keep()` value, which the component resolves for the direction it reads (an object style
 * that holds one makes the component read it in every render; a function style that returns one, in that render).
 */
export function createStyled<T>(
  useTheme: () => T,
  useCondition: () => NativeCondition,
  remBase: number,
  motion?: Motion,
  plugins: readonly NativePlugin[] = [],
  hasInputMemo = false
): Styled<T> {
  // What a component given a handle of a sheet in `style` renders through.
  const ThemedStyle = createThemedStyle(useTheme, useCondition, remBase)
  const styled = (given: ElementType, givenOptions: StyledOptions = {}) => {
    assertNativeTag(given)
    // Over a styled component this is one component: its base, its styles first, its options merged.
    const { base: tag, styles: innerStyles, options } = flattenStyled(given, givenOptions)
    const { shouldForwardProp: shouldForward, mapProps } = options
    const settings: NativeSettings = {
      remBase,
      name: options.name ?? readComponentName(tag),
      motion,
      resolvesMarked: plugins.length === 0,
    }
    // In development, what a write into the frozen argument of a style function is thrown again with.
    const owner = readStyleOwner(settings.name)

    return (...given: NativeStyleInput[]) => {
      const styles = [...innerStyles, ...given]
      // A handle of a sheet made from a function of the theme has no theme among the styles of a component.
      rejectThemedEntries(styles, 'styled()')
      // Without plugins, the component reads the direction when an object style holds a value that its handler resolves (`dir()`).
      const isHandled = styles.some(
        (style) => typeof style !== 'function' && !!style && holdsHandledValue(style)
      )
      const keys = styles.map((style) =>
        typeof style === 'function' || !style ? NO_KEYS : (collectKeys(style) ?? NO_KEYS)
      )
      const kinds = styles.map((style, index): Kind => {
        if (typeof style === 'function') return 'function'
        const {
          isConditional,
          states: own,
          attributes: ownAttributes,
          queries: ownQueries,
        } = keys[index]
        if (isConditional || own.length > 0 || ownAttributes.length > 0) return 'conditional'
        return ownQueries.length > 0 ? 'window' : 'fixed'
      })
      // A `Text` (or a component marked `readsTextScope`) reads the text scope; it and a component that names a text key or has a function style provide it. Decided here, so that the tree of a component never changes between renders.
      const isReader = readsText(tag)
      const isProvider = providesText(isReader, styles)
      // The queries of the object styles come first, so that the key of a render starts with theirs.
      const queries = joinItems(keys.map((found) => found.queries))
      const hasScheme = keys.some((found) => found.hasScheme)
      // The states of the object styles; hover and focus among them are kept from the component's events.
      const states = joinItems(keys.map((found) => found.states))
      // The data attributes the object styles test (`&[data-on]`): their props tell the state, and are not forwarded.
      const attributes = joinItems(keys.map((found) => found.attributes))
      // Whether the object styles animate: then the component renders the animated form of its component.
      const isAnimated = styles.some((style) => isMovingStyle(style, motion))
      // A component that animates keeps its press too, so that its style is a list and not a function.
      const heldNames: HeldName[] = states.filter(isHeldName)
      if (isAnimated && states.includes('pressed')) heldNames.push('pressed')
      // Whether it renders the animated form: from the start, or from the first function style that animates.
      let isWrapped = isAnimated

      /** The object styles of `kind`, resolved for `state` and registered with the platform. */
      const register = (kind: Kind, state?: WindowState): Record<string, NativeStyleObject> => {
        const pairs = styles.flatMap((style, index) =>
          kinds[index] === kind && style
            ? [
                [
                  `s${index}`,
                  toNativeStyle(style as Record<string, unknown>, undefined, settings, state),
                ],
              ]
            : []
        )
        // A style with a length in `em` is not the platform's yet: it is kept as it is, and resolved in each render.
        const plain = pairs.filter(([, style]) => !isEmStyle(style))
        const made = plain.length > 0 ? platformStyleSheet.create(Object.fromEntries(plain)) : {}
        return plain.length === pairs.length ? made : { ...Object.fromEntries(pairs), ...made }
      }
      const registered = register('fixed')
      const byWindow = new Map<string, Record<string, NativeStyleObject>>()

      /** The styles that depend on the window only, for the key of a render: registered once for each set of matching queries. */
      const readWindowStyles = (key: string) => {
        const windowKey = key.slice(0, queries.length)
        let found = byWindow.get(windowKey)
        if (found === undefined) {
          found = register('window', readWindowState())
          byWindow.set(windowKey, found)
        }
        return found
      }

      // The conditional object styles as they were resolved, by the theme of the condition (held weakly),
      // then by the rest of what resolving them reads (see `readResolved`).
      const resolvedByTheme = new WeakMap<object, Map<string, NativeStyleObject>>()
      const resolvedWithoutTheme = new Map<string, NativeStyleObject>()

      /**
       * The object style at `index`, which has condition or state keys, resolved for the render: made once
       * for each theme of the condition, color scheme of the provider, key of the window (the queries that
       * match, and the system color scheme where it is read) and set of states, and the same object after.
       * The style is fixed when the component is made, as the fixed styles are, and what resolves it reads
       * nothing else, so the resolved style is the same.
       */
      const readResolved = (
        index: number,
        key: string,
        condition: NativeCondition,
        state: WindowState | undefined,
        interaction: InteractionState | undefined
      ): NativeStyleObject => {
        const { theme, colorScheme = '', name = '' } = condition
        let found = theme === undefined ? resolvedWithoutTheme : resolvedByTheme.get(theme)
        if (found === undefined) {
          found = new Map()
          resolvedByTheme.set(theme as object, found)
        }
        const states = STATE_ORDER.map((name) => (interaction?.[name] === true ? '1' : '0')).join(
          ''
        )
        const cacheKey = `${index}|${key}|${colorScheme}|${name}|${states}|${interaction?.attributes?.join(',') ?? ''}`
        let resolved = found.get(cacheKey)
        if (resolved === undefined) {
          const style = styles[index] as Record<string, unknown>
          resolved = toNativeStyle(style, condition, settings, state, interaction)
          found.set(cacheKey, resolved)
        }
        return resolved
      }

      // The direction of the render in progress: set by the component just before its render, which reads it at once.
      let direction: NativeDirection | undefined

      /** `style` through the plugins, for the direction of the render. */
      const directed = (style: NativeStyleObject) => {
        const result = applyPlugins(style, plugins, direction)
        // What a plugin made may hold an em that the style it was given did not.
        if (result !== style) markEms(result)
        return result
      }

      /** The entries of a render with their ems as points: the last step of the styles. */
      const sized = createElementEms(remBase, settings.name, isProvider)

      /** The styles of a render, in order, for the key of the render, the providers, the window and what the component is doing. */
      const resolve = (
        key: string,
        condition: NativeCondition | undefined,
        results: StyleResult[] | undefined,
        state: WindowState | undefined,
        interaction?: InteractionState
      ) =>
        styles.flatMap((_style, index) => {
          switch (kinds[index]) {
            case 'fixed':
              return [directed(registered[`s${index}`])]
            case 'window':
              return [directed(readWindowStyles(key)[`s${index}`])]
            case 'conditional':
              // A conditional style is rendered by a component that reads the condition: there is one.
              return [
                directed(
                  readResolved(index, key, condition as NativeCondition, state, interaction)
                ),
              ]
            default: {
              const result = (results as StyleResult[])[index]
              return result
                ? [directed(toNativeStyle(result, condition, settings, state, interaction))]
                : []
            }
          }
        })

      /** `list` as the component is given it: for reduced motion when it animates and the system asks for less. */
      const finishList = (given: unknown[]) => {
        // An entry that has a key that a later one covers (`marginLeft` before `margin`) is copied without it.
        const list = dropCovered(given)
        return isWrapped && readReducedMotion()
          ? list.map((entry) => (motion as Motion).reduce(entry as NativeStyleObject))
          : (list as unknown[])
      }

      /**
       * The `style` of a component whose styles name `used`: for a `Pressable` that names `pressed` (or
       * is given a function `style`) and does not animate, a function of what it reports, so that it
       * renders again on a press; else the list for what the props and `held` say. A `style` prop that is
       * a function is called with the same `{ pressed }`, and its result comes last.
       */
      const createStateStyle = (parts: StateRender) => {
        const { props, used, styleOf, held, isMoving, tested, component, parent } = parts
        const base = readInteraction(props, held?.states, tested)
        const own = props.style
        const entriesOf = (interaction: InteractionState, press: PressState) => {
          const given = typeof own === 'function' ? (own as OwnStyle)(press) : own
          markEms(given)
          return sized(toEntries([...styleOf(interaction), given]), parent)
        }
        // The animated component reads a list: an animated Pressable is told its press by `held`.
        const isPressDriven =
          !isMoving &&
          component === platformPressable &&
          (used.includes('pressed') || typeof own === 'function')
        // The entries for a press the platform reported (`undefined`: the one the props say).
        const entriesAt = (pressed: boolean | undefined) =>
          pressed === undefined
            ? entriesOf(base, { pressed: base.pressed === true })
            : entriesOf({ ...base, pressed: pressed || base.pressed === true }, { pressed })
        const build = (pressed: boolean | undefined) => {
          const entries = entriesAt(pressed)
          return finishList(isReader ? withScope(parent, entries) : entries)
        }
        return {
          style: isPressDriven ? ({ pressed }: PressState) => build(pressed) : build(undefined),
          // The scope for the children of the same press.
          scopeFor: (pressed: boolean) =>
            extendScope(parent, entriesAt(isPressDriven ? pressed : undefined)),
        }
      }

      /** Warns, in development, about each state of `used` that is kept from events but that no style names as held. */
      const warnAboutUnheldStates = (used: readonly StateName[]) => {
        for (const name of used) {
          if (isHeldName(name) && !heldNames.includes(name)) {
            warnAboutUnheldState(name, settings.name)
          }
        }
      }

      /** The element of a component with no states: its entries are the same for every press, and its children get the scope they make. */
      const renderPlain = ({ component, forwarded, entries, parent, hasChildren }: PlainRender) => {
        forwarded.style = finishList(isReader ? withScope(parent, entries) : entries)
        const element = createElement(component, forwarded)
        return hasChildren ? provideScope(element, extendScope(parent, entries)) : element
      }

      // Reads the text scope (`use`), so it is a hook: called in the render of a component of this file.
      const useRender = (
        received: Record<string, unknown>,
        key = '',
        condition?: NativeCondition,
        results?: StyleResult[],
        state?: WindowState,
        found?: StyleKeys,
        held?: HeldStates
      ): ReactNode => {
        // A handle in `style` is resolved by a component that reads the providers and the window for it,
        // and renders this one again with its entry; after the hooks of this one, which stay the same.
        if (hasThemedEntry(received.style)) {
          return createElement(ThemedStyle, { props: received, component: Component })
        }
        // A plain value of `useStyleValue` (a styling with no animated entry) is its number from here on.
        const style = resolvePlainValues(received.style, motion)
        const props = style === received.style ? received : { ...received, style }
        // The states of the function styles are known once they ran; they come after the others.
        const used = addFound(states, found?.states)
        const tested = addFound(attributes, found?.attributes)
        const hasStates = used.length > 0 || tested.length > 0
        // `as` replaces a built-in component, or a component whose filter rejects it; elsewhere it is a prop.
        const replaces = !!props.as && isReplaced(tag, shouldForward)
        if (replaces) assertNativeAs(props.as, settings.name)
        const forwarded = pickProps(props, (name) =>
          isForwarded(name, hasStates, tested, replaces, shouldForward)
        )
        const own = replaces ? (props.as as ElementType) : tag
        // The animated form too for a render whose `style` holds a shared value: per render, not per component.
        const isMoving = isWrapped || hasLiveValue(props.style, motion)
        const component = isMoving ? (motion as Motion).wrap(own) : own
        const parent = isProvider ? use(TextScopeContext) : NO_SCOPE
        const hasChildren = isProvider && forwarded.children != null
        if (!hasStates) {
          markEms(props.style)
          const list = toEntries([...resolve(key, condition, results, state), props.style])
          const entries = sized(list, parent)
          return renderPlain({ component, forwarded, entries, parent, hasChildren })
        }
        warnAboutUnheldStates(used)
        const styleOf = (interaction: InteractionState) =>
          resolve(key, condition, results, state, interaction)
        const { style: stateStyle, scopeFor } = createStateStyle({
          props,
          used,
          styleOf,
          held,
          isMoving,
          tested,
          component: own,
          parent,
        })
        forwarded.style = stateStyle
        // Function children follow the press, so their result is wrapped; any other children stay as given.
        const followsPress = hasChildren && typeof forwarded.children === 'function'
        if (followsPress) {
          forwarded.children = followPress(
            forwarded.children as (state: { pressed: boolean }) => ReactNode,
            scopeFor
          )
        }
        if (held) Object.assign(forwarded, createHeldHandlers(heldNames, props, held))
        const element = createElement(component, forwarded)
        return hasChildren && !followsPress ? provideScope(element, scopeFor(false)) : element
      }

      const StaticStyled = (props: Record<string, unknown>) => useRender(props)
      const WindowStyled = (props: Record<string, unknown>) =>
        useRender(props, useMediaKey(queries, false, remBase, isAnimated))
      const useConditionalElement = (props: Record<string, unknown>, held?: HeldStates) => {
        const condition = useCondition()
        const shouldWatchScheme = hasScheme && condition.colorScheme === undefined
        const key = useMediaKey(queries, shouldWatchScheme, remBase, isAnimated)
        return useRender(props, key, condition, undefined, readStateFor(queries), undefined, held)
      }
      const { run: runFunctionStyles, memo } = createFunctionStyles({
        name: settings.name,
        styles,
        owner,
        motion,
        isAnimated,
        isEnabled: options.inputMemo ?? hasInputMemo,
      })
      const useDynamicElement = (props: Record<string, unknown>, held?: HeldStates) => {
        const theme = useTheme()
        const condition = useCondition()
        // One argument for every function of the element in this render, frozen in development.
        const run = (watch?: Watch) => {
          const made = owner
            ? Object.freeze({ ...props, theme: guardTheme(theme as object, settings.name ?? '') })
            : { ...props, theme }
          return runFunctionStyles(watch ? watch(made) : made)
        }
        const { results, found, isMoving } =
          memo === undefined ? run() : (memo.recall(props, theme) ?? memo.record(props, theme, run))
        if (isMoving && !isWrapped) {
          isWrapped = true
          warnAboutLateMotion(settings.name)
        }
        // Without plugins, a function style that returns a value that its handler resolves makes this render read the direction.
        if (plugins.length === 0 && !isHandled) {
          direction = results.some((result) => !!result && holdsHandledValue(result))
            ? use(DirectionContext)
            : undefined
        }
        const all = found === undefined ? queries : joinItems([queries, found.queries])
        const shouldWatchScheme =
          (hasScheme || !!found?.hasScheme) && condition.colorScheme === undefined
        // The same hook in every render: what it watches follows what the styles of this render name.
        const key = useMediaKey(all, shouldWatchScheme, remBase, isMoving)
        return useRender(props, key, condition, results, readStateFor(all), found, held)
      }
      const ConditionalStyled = (props: Record<string, unknown>) => useConditionalElement(props)
      const DynamicStyled = (props: Record<string, unknown>) => useDynamicElement(props)
      const hasFunction = kinds.includes('function')
      // Hover and focus are kept as state: one hook more, in every render of this component.
      const useElement = hasFunction ? useDynamicElement : useConditionalElement
      const HeldStyled = (props: Record<string, unknown>) => useElement(props, useHeldStates())
      // The component that reads only what the styles need.
      let Component: (props: Record<string, unknown>) => ReactNode =
        queries.length > 0 || isAnimated ? WindowStyled : StaticStyled
      if (kinds.includes('conditional')) Component = ConditionalStyled
      if (hasFunction) Component = DynamicStyled
      if (heldNames.length > 0) Component = HeldStyled
      if (plugins.length > 0 || isHandled) {
        // With plugins the component calls their hooks first, then renders as it would have.
        const Inner = Component
        const PluginStyled = (props: Record<string, unknown>) => {
          direction = useDirection()
          return Inner(props)
        }
        Component = PluginStyled
      }
      const parts = { base: tag, styles, options }
      if (mapProps === undefined) return registerStyled(Component, parts)
      // The props are mapped before anything else; a handle in `style` renders `Component` again with its
      // entry, which is already mapped, so that one stays the component itself.
      const Mapped = Component
      return registerStyled(
        (props: Record<string, unknown>) =>
          Mapped((mapProps as (props: Record<string, unknown>) => Record<string, unknown>)(props)),
        parts
      )
    }
  }
  return styled as unknown as Styled<T>
}
