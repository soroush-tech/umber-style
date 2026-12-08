import {
  computed,
  defineComponent,
  h,
  inject,
  mergeProps,
  provide,
  ref,
  watch,
  type Component,
  type ComputedRef,
  type InjectionKey,
  type PropType,
  type Ref,
} from 'vue'
import { type ColorScheme, type DeepPartial, type Engine, type ThemeInput } from '@umber-style/core'
import {
  createScopeClassName,
  mergeTheme,
  readDefaultName,
  readThemeOrEmpty,
  readThemeSet,
  resolveThemeInput,
  type ThemeScopeValue,
  type ThemeSetProps,
} from '@umber-style/core/internal'
import { injectCache } from './CacheProvider'
import type { ThemeProviderProps, ThemeSet, ThemeSetProviderProps } from './types'

/**
 * What the providers of one style give below them: the real theme, its view (references for tokens,
 * the same object while only the values of variables change), and the wrapper of the nearest nested
 * provider (null under the outermost provider, which renders no element; nothing with no provider), and
 * the engine of the nearest provider: a provider of another engine (under a `CacheProvider`, the engine of
 * another cache) is the outermost one of its cache.
 */
export interface ThemeKeys<T> {
  /** The real theme of the nearest provider. */
  theme: InjectionKey<ComputedRef<T>>
  /** Its view: references for tokens. */
  view: InjectionKey<ComputedRef<T>>
  /** The wrapper of the nearest nested provider, or null under the outermost one. */
  scope: InjectionKey<ComputedRef<ThemeScopeValue | null>>
  /** The themes of the nested providers down to the nearest one, merged; undefined where none is above. */
  nested: InjectionKey<ComputedRef<T | undefined>>
  /** The engine of the nearest provider. */
  engine: InjectionKey<Engine<T>>
  /** The theme set of the nearest provider that was given `themes`: what a switch of the theme reads. */
  set: InjectionKey<Readonly<Ref<ThemeSet<T> | undefined>>>
}

/** Makes the keys of one style. */
export function createThemeKeys<T>(): ThemeKeys<T> {
  return {
    theme: Symbol('theme'),
    view: Symbol('view'),
    scope: Symbol('scope'),
    nested: Symbol('nested'),
    engine: Symbol('engine'),
    set: Symbol('set'),
  }
}

/**
 * Makes the `ThemeProvider` of an engine. Its theme (or what a function of the theme above returns) is
 * merged over the theme above and provided below it, with its view.
 *
 * - The outermost provider (none above it) renders no element: its theme is declared on `:root`, in
 *   `setup` and again when it changes, which renders no styled component. It gives the engine its base
 *   theme when it has none.
 * - A nested provider renders its wrapper: the theme class of the theme it was given (with the boundary
 *   and scheme markers), the theme class of the themes of the nested providers above it and its own,
 *   merged (for where it is not inside their wrappers; the outermost theme is left out, as it is on
 *   `:root` or on the class of `<html>`), and the scope class, which has `display: contents`.
 * - With `isRoot` it renders no element and makes no rule: the app puts `themeClass(theme)` on an
 *   ancestor, usually `<html>`.
 * - With `themes` (a set of named themes) the outermost provider declares one root rule for the whole
 *   set, keyed by an attribute on `<html>`; a nested one follows that attribute or, with `mode`, stays on
 *   one name (its wrapper has the attribute). A provider given `theme` is as it always was.
 *
 * Whether a provider is the outermost one, and `isRoot`, are read once, in `setup`. Under a
 * `CacheProvider` it works with the engine over the cache that the provider gives (the same base theme,
 * the prefix of that cache), and is the outermost one when the nearest provider above it has another
 * engine: its theme is declared on `:root` in that cache.
 */
export function createThemeProvider<T extends object>(
  baseEngine: Engine<T>,
  keys: ThemeKeys<T>
): Component<ThemeProviderProps<T> | ThemeSetProviderProps<T>> {
  // What a provider reads as the set above it where there is none.
  const noSet = ref<ThemeSet<T> | undefined>(undefined)
  // The props are read through the component's own options, which a declaration cannot name portably.
  return defineComponent({
    name: 'ThemeProvider',
    // The attributes go to the wrapper of a nested provider; the outermost one has no element for them.
    inheritAttrs: false,
    props: {
      /** The theme, or the part of it that this subtree changes; or a function of the theme above that returns it. */
      theme: { type: [Object, Function] as PropType<ThemeInput<T>>, default: undefined },
      colorScheme: { type: String as PropType<ColorScheme>, default: undefined },
      as: { type: String, default: 'div' },
      /** Renders no element, no class and no rule: the app puts `themeClass(theme)` on an ancestor, usually `<html>`. */
      isRoot: { type: Boolean, default: false },
      /** One theme for each name: with it the provider has a set of themes instead of `theme`. */
      themes: { type: Object as PropType<Record<string, ThemeInput<T>>>, default: undefined },
      defaultTheme: { type: String, default: undefined },
      mode: { type: String, default: undefined },
      colorSchemes: { type: Object as PropType<Record<string, ColorScheme>>, default: undefined },
      system: { type: Object as PropType<{ light: string; dark: string }>, default: undefined },
      attribute: { type: String, default: undefined },
      storageKey: { type: String, default: undefined },
    },
    setup(props, { attrs, slots }) {
      const cache = injectCache()
      const engine = cache === undefined ? baseEngine : baseEngine.withCache(cache)
      const outer = inject(keys.theme, null)
      const outerSet = inject(keys.set, noSet)
      // The scope of a provider of another engine (another cache) is not this one's: it starts its own.
      const isSameEngine = inject(keys.engine, null) === engine
      const scope = isSameEngine ? inject(keys.scope, null) : null
      const above = isSameEngine ? inject(keys.nested, null) : null
      const isNested = scope !== null && !props.isRoot
      // Every build throws for what cannot be a set; a provider given `theme` alone gets undefined.
      const set = readThemeSet(props as unknown as ThemeSetProps, {
        isOutermost: scope === null && !props.isRoot,
        isRequired: true,
      })
      const name = set && (set.mode ?? readDefaultName(set))
      const readOuter = () => outer?.value ?? engine.givenTheme
      const givens = computed((): Record<string, DeepPartial<T>> => {
        const resolve = (input: unknown) =>
          resolveThemeInput(
            input as ThemeInput<T>,
            readThemeOrEmpty(readOuter()),
            baseEngine.guardTheme
          )
        const { themes } = props
        if (themes === undefined) return { '': resolve(props.theme) }
        return Object.fromEntries(Object.keys(themes).map((each) => [each, resolve(themes[each])]))
      })
      const given = computed(() => givens.value[name ?? ''])
      // The first provider gives the engine the shape of its tokens, before its children are set up. It is
      // not a given base theme: what has no provider above never reads it.
      engine.adoptTheme(given.value as T)
      // A provider that stays on a name starts from the theme that name has above, so that it never mixes with the page.
      const readBase = () =>
        (set?.mode === undefined ? undefined : outerSet.value?.themes[set.mode]) ?? readOuter()
      const merged = computed(() => mergeTheme(readBase(), given.value))
      // The whole theme of each name: what a root rule declares and what a switch of the theme reads.
      const mergedByName = computed((): Record<string, T> => {
        if (set === undefined) return {}
        return Object.fromEntries(
          set.names.map((each) => [
            each,
            mergeTheme(
              isNested ? (outerSet.value?.themes[each] ?? readOuter()) : readOuter(),
              givens.value[each]
            ),
          ])
        ) as Record<string, T>
      })
      // The themes of the nested providers down to this one, merged; the outermost theme is on `:root`.
      const nested = computed(() =>
        isNested ? mergeTheme(above?.value, given.value) : above?.value
      )
      const wrapper = computed((): ThemeScopeValue => {
        if (set === undefined) {
          return {
            as: props.as,
            className: createScopeClassName(
              engine,
              given.value,
              nested.value as never,
              props.colorScheme
            ),
          }
        }
        const kind = set.mode === undefined ? 'following' : 'fixed'
        const own = engine.declareThemeSet(
          set,
          kind === 'fixed'
            ? { [set.mode as string]: merged.value }
            : (givens.value as Record<string, T>),
          kind
        )
        return {
          as: props.as,
          className: [own, engine.scopeClass()].join(' '),
          ...(set.mode !== undefined && { attributes: { [set.attribute]: set.mode } }),
        }
      })
      provide(keys.engine, engine)
      provide(keys.theme, merged)
      provide(keys.nested, nested)
      provide(
        keys.set,
        set === undefined
          ? outerSet
          : computed((): ThemeSet<T> => ({
              names: set.names,
              defaultTheme: set.defaultTheme,
              attribute: set.attribute,
              storageKey: set.storageKey,
              system: set.system,
              colorSchemes: set.colorSchemes,
              themes: mergedByName.value,
            }))
      )
      provide(
        keys.view,
        computed(() => engine.createThemeView(merged.value))
      )
      provide(keys.scope, isNested ? wrapper : (scope ?? computed(() => null)))
      if (scope === null && !props.isRoot) {
        const declare = () =>
          set === undefined
            ? engine.declareRoot(merged.value, props.colorScheme)
            : engine.declareRootSet(set, mergedByName.value)
        declare()
        watch([merged, mergedByName, () => props.colorScheme], declare)
      }
      return () =>
        isNested
          ? h(
              props.as,
              mergeProps({ ...wrapper.value.attributes, class: wrapper.value.className }, attrs),
              slots.default?.()
            )
          : slots.default?.()
    },
  }) as unknown as Component<ThemeProviderProps<T> | ThemeSetProviderProps<T>>
}

/** Makes `ThemeScope` and `useThemeClass` over the keys of one style. */
export function createThemeScope<T>(keys: ThemeKeys<T>) {
  /** The class string of the wrapper of the nearest nested provider, reactive; undefined under the outermost provider, or none. Call it in `setup`. */
  const useThemeClass = (): ComputedRef<string | undefined> => {
    const scope = inject(keys.scope, null)
    return computed(() => scope?.value?.className)
  }

  /** Renders the wrapper of the nearest nested provider again around its slot, for content that a teleport puts elsewhere; under the outermost provider, or none, the slot alone. */
  const ThemeScope = defineComponent({
    name: 'ThemeScope',
    setup(_props, { slots }) {
      const scope = inject(keys.scope, null)
      return () => {
        const value = scope?.value
        return value
          ? h(value.as, { ...value.attributes, class: value.className }, slots.default?.())
          : slots.default?.()
      }
    },
  })

  return { useThemeClass, ThemeScope }
}
