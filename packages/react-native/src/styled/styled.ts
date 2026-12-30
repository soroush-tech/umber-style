import { createElement, type ElementType, type ReactNode, use } from 'react'
import { rejectThemedEntries, type Watch } from '@umber-style/core/internal'
import {
  guardTheme,
  readStyleOwner,
  type WindowState,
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
  listHeardStates,
} from '../state'
import {
  dropCovered,
  markEms,
  type NativeStyleInput,
  type NativeStyleObject,
  platformPressable,
} from '../native'
import {
  collectKeys,
  NO_KEYS,
  toNativeStyle,
  type NativeSettings,
  type StyleKeys,
} from './toNativeStyle'
import { hasThemedEntry, replaceHandles } from '../theme'
import type { Motion, NativeDirection, NativePlugin, Styled, StyledOptions } from '../types'
import { applyPlugins, holdsHandledValue, useDirection } from './nativePlugins'
import { chooseForm, resolvePlainValues } from './liveStyle'
import { DirectionContext } from './DirectionContext'
import { assertNativeAs, flattenStyled, isReplaced, registerStyled } from './flatStyled'
import { createFunctionStyles } from './styleMemo'
import { createElementEms } from './elementEms'
import { registerStyles } from './registerStyles'
import { createResolvedCache } from './entryParts'
import { listOwnHeld, noteInstanceForm } from './instanceForm'
import { useStyleProp } from './styleProp'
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
  givePointerEvents,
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
  type StateRender,
  type StyleResult,
  toEntries,
  warnAboutUnheldStates,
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
 * The `style` prop is resolved as the styles are (`styleProp.ts`): its state, media and condition keys, and
 * those of the sheet entries and handles it holds, apply, and with `motion` its motion is translated. It
 * changes no hook of a component, and no element but for motion, which keeps its instance in the animated
 * form: every component keeps one state (`useHeldStates`) and calls one media key for its `style`, which
 * subscribes to nothing while the style names no query and holds no motion.
 *
 * With `motion` (the `animated` option), a component whose styles have an animation or transition key
 * renders the animated form of its component that `motion` makes, and its styles keep those keys,
 * translated. Whether it animates is known from its object styles when it is made, or from a function
 * style when one returns such a key, which is kept for each instance (`instanceForm.ts`). A component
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
  // For the `style` prop only: both read with `use`, so a render may leave them out.
  const readTheme = useTheme
  const readCondition = useCondition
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
      // What an instance that mounts now starts as: animated from the start, or once a function style animated in any instance.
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
        return registerStyles(pairs as [string, NativeStyleObject][])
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

      const readCached = createResolvedCache()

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
      ): NativeStyleObject =>
        readCached(`${index}|${key}`, condition, interaction, () => {
          const style = styles[index] as Record<string, unknown>
          return toNativeStyle(style, condition, settings, state, interaction)
        })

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

      /** `list` as the component is given it: for reduced motion when the render animates and the system asks for less. */
      const finishList = (given: unknown[], isMoving: boolean) => {
        // An entry that has a key that a later one covers (`marginLeft` before `margin`) is copied without it.
        const list = dropCovered(given)
        return isMoving && readReducedMotion()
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
        const { props, used, styleOf, propStyleOf, held, isMoving, tested, component, parent } =
          parts
        const base = readInteraction(props, held.states, tested)
        const own = props.style
        const entriesOf = (interaction: InteractionState, press: PressState) => {
          const given =
            typeof own === 'function' ? (own as OwnStyle)(press) : propStyleOf(interaction)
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
          return finishList(isReader ? withScope(parent, entries) : entries, isMoving)
        }
        return {
          style: isPressDriven ? ({ pressed }: PressState) => build(pressed) : build(undefined),
          // The scope for the children of the same press.
          scopeFor: (pressed: boolean) =>
            extendScope(parent, entriesAt(isPressDriven ? pressed : undefined)),
        }
      }

      /** The element of a component with no states: its entries are the same for every press, and its children get the scope they make. */
      const renderPlain = (parts: PlainRender) => {
        const { component, isMoving, forwarded, entries, parent, hasChildren } = parts
        forwarded.style = finishList(isReader ? withScope(parent, entries) : entries, isMoving)
        givePointerEvents(forwarded)
        const element = createElement(component, forwarded)
        return hasChildren ? provideScope(element, extendScope(parent, entries)) : element
      }

      // Has hooks (the held states and the media key of `style`), the same ones in every render.
      const useRender = (
        received: Record<string, unknown>,
        key = '',
        condition?: NativeCondition,
        results?: StyleResult[],
        state?: WindowState,
        found?: StyleKeys,
        isRunMoving = false
      ): ReactNode => {
        const held = useHeldStates()
        // The form is this instance's own; once one of its renders animates, later instances start so.
        const { memory } = held
        noteInstanceForm(memory, isRunMoving, isWrapped, settings.name)
        isWrapped ||= isRunMoving
        // A handle in `style` is the entry of its sheet for the theme from here on.
        const given = hasThemedEntry(received.style)
          ? replaceHandles(received.style, readTheme())
          : received.style
        // A plain value of `useStyleValue` (a styling with no animated entry) is its number from here on.
        const style = resolvePlainValues(given, motion)
        const props = style === received.style ? received : { ...received, style }
        const propStyle = useStyleProp(style, settings, readCondition)
        // Motion in `style` keeps this instance in the animated form, from the first render that has it.
        if (propStyle.isMoving) memory.isKeptAnimated = true
        const styleStates = propStyle.keys?.states ?? []
        // The states of the function styles are known once they ran; they come after the others.
        const ownUsed = addFound(states, found?.states)
        const ownTested = addFound(attributes, found?.attributes)
        const used = addFound(ownUsed, propStyle.keys?.states)
        const tested = addFound(ownTested, propStyle.keys?.attributes)
        const hasStates = used.length > 0 || tested.length > 0
        // `as` replaces a built-in component, or a component whose filter rejects it; elsewhere it is a prop.
        const replaces = !!props.as && isReplaced(tag, shouldForward)
        if (replaces) assertNativeAs(props.as, settings.name)
        const forwarded = pickProps(props, (name) =>
          isForwarded(name, hasStates, tested, replaces, shouldForward)
        )
        const own = replaces ? (props.as as ElementType) : tag
        // The animated form too for a shared value in `style`, and for good after a `layout` or motion in it.
        const form = chooseForm(own, memory, props, forwarded, motion)
        const { isMoving, component } = form
        const parent = isProvider ? use(TextScopeContext) : NO_SCOPE
        const hasChildren = isProvider && forwarded.children != null
        const { isTransitioning } = form
        const press = { memory, isTransitioning, component: own, used, style: props.style }
        const names = listOwnHeld(heldNames, press)
        const heard = listHeardStates(names, styleStates, isMoving, held.states)
        if (heard.length > 0) Object.assign(forwarded, createHeldHandlers(heard, props, held))
        // A `Pressable` keeps a press of its own, which only a function `style` updates: once the `style`
        // prop named `pressed` it keeps getting one, so that no press stays as it was.
        const followsOwnPress = !isMoving && own === platformPressable
        if (followsOwnPress && styleStates.includes('pressed')) held.memory.isPressFollowed = true
        const isPressKept = followsOwnPress && held.memory.isPressFollowed
        if (!hasStates && !isPressKept) {
          const propEntries = propStyle.resolve()
          markEms(propEntries)
          const list = toEntries([...resolve(key, condition, results, state), propEntries])
          const entries = sized(list, parent)
          return renderPlain({ component, isMoving, forwarded, entries, parent, hasChildren })
        }
        warnAboutUnheldStates(used, heard, settings.name)
        const styleOf = (interaction: InteractionState) =>
          resolve(key, condition, results, state, interaction)
        const { style: stateStyle, scopeFor } = createStateStyle({
          props,
          used: isPressKept ? joinItems([used, ['pressed']]) : used,
          styleOf,
          propStyleOf: propStyle.resolve,
          held,
          isMoving,
          tested,
          component: own,
          parent,
        })
        forwarded.style = stateStyle
        givePointerEvents(forwarded)
        // Function children follow the press, so their result is wrapped; any other children stay as given.
        // Only for the states of the component's own styles: the `style` prop must not change the tree.
        const followsPress =
          (ownUsed.length > 0 || ownTested.length > 0) &&
          hasChildren &&
          typeof forwarded.children === 'function'
        if (followsPress) {
          forwarded.children = followPress(
            forwarded.children as (state: { pressed: boolean }) => ReactNode,
            scopeFor
          )
        }
        const element = createElement(component, forwarded)
        return hasChildren && !followsPress ? provideScope(element, scopeFor(false)) : element
      }

      const StaticStyled = (props: Record<string, unknown>) => useRender(props)
      const WindowStyled = (props: Record<string, unknown>) =>
        useRender(props, useMediaKey(queries, false, remBase, isAnimated))
      const ConditionalStyled = (props: Record<string, unknown>) => {
        const condition = useCondition()
        const shouldWatchScheme = hasScheme && condition.colorScheme === undefined
        const key = useMediaKey(queries, shouldWatchScheme, remBase, isAnimated)
        return useRender(props, key, condition, undefined, readStateFor(queries))
      }
      const { run: runFunctionStyles, memo } = createFunctionStyles({
        name: settings.name,
        styles,
        owner,
        motion,
        isAnimated,
        isEnabled: options.inputMemo ?? hasInputMemo,
      })
      const DynamicStyled = (props: Record<string, unknown>) => {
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
        return useRender(props, key, condition, results, readStateFor(all), found, isMoving)
      }
      // The component that reads only what the styles need.
      let Component: (props: Record<string, unknown>) => ReactNode =
        queries.length > 0 || isAnimated ? WindowStyled : StaticStyled
      if (kinds.includes('conditional')) Component = ConditionalStyled
      if (kinds.includes('function')) Component = DynamicStyled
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
      // The props are mapped before anything else.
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
