import {
  computed,
  defineComponent,
  h,
  inject,
  mergeProps,
  onBeforeUnmount,
  onMounted,
  provide,
  ref,
  ssrContextKey,
  watch,
  type Component,
  type ComputedRef,
  type InjectionKey,
  type PropType,
  type Ref,
} from 'vue'
import {
  type ColorScheme,
  type DeepPartial,
  type Engine,
  type SystemOption,
  type ThemeChoices,
  type ThemeInput,
} from '@umber-style/core'
import {
  createScopeClassName,
  mergeTheme,
  PAGE_SWITCH_KEY,
  readSwitchKey,
  readDefaultName,
  readDeviceDark,
  watchDeviceScheme,
  SYSTEM_THEME,
  readShownName,
  readSwitchAttribute,
  readThemeOrEmpty,
  readThemeSet,
  recordRenderedRoot,
  resolveThemeInput,
  themeSwitch,
  themeSwitchScript,
  type ThemeScopeValue,
  type ThemeSetProps,
  type ThemeSetSettings,
} from '@umber-style/core/internal'
import { injectCache } from './CacheProvider'
import { holdRenderedTheme, provideRenderedTheme, type RenderedTheme } from './hydratedTheme'
import { provideChoices } from './themeChoices'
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
  /** What the server rendered, under a switch that hydrated. */
  rendered: InjectionKey<RenderedTheme<T>>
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
    rendered: Symbol('rendered'),
  }
}

/** What the wrapper of a nested provider with `themes` is made from. */
interface SetWrapperParts<T> {
  as: string
  /** What each name was given, resolved against the theme above. */
  givens: Record<string, DeepPartial<T>>
  /** The whole theme of each name. */
  mergedByName: Record<string, T>
  /** Every theme that the provider above can show. */
  inherited: T[]
  /** The name that the switch shows. */
  current: string | undefined
}

/** The wrapper of a nested provider with `themes`: its set classes and, with a `switchKey`, the attribute of the name shown. */
function createSetWrapper<T extends object>(
  engine: Engine<T>,
  set: ThemeSetSettings,
  { as, givens, mergedByName, inherited, current }: SetWrapperParts<T>
): ThemeScopeValue {
  const own =
    set.switchKey === undefined
      ? engine.declareThemeSet(set, givens as Record<string, T>, 'following')
      : engine.declareThemeSet(set, mergedByName, 'switch', inherited)
  const attribute = set.switchKey === undefined ? undefined : readSwitchAttribute(set, current)
  return {
    as,
    className: [own, engine.scopeClass()].join(' '),
    ...(attribute !== undefined && { attributes: { [set.attribute]: attribute } }),
  }
}

/** What `startSwitch` reads and writes of a provider. */
interface SwitchParts {
  /** The name given by the `theme` prop, which controls the provider; it changes with the prop. */
  controlled: ComputedRef<string | undefined>
  /** The name that the switch shows. */
  current: ComputedRef<string | undefined>
  /** The name in the store. */
  stored: Ref<string | undefined>
  /** Whether the device prefers dark, written while the switch follows it. */
  isDeviceDark: Ref<boolean>
  /** The wrapper element of a nested provider. */
  element: Ref<Element | null>
}

/** Keeps `isDeviceDark` while the switch shows `'system'`; returns what stops it. */
function followDevice({ current, isDeviceDark }: SwitchParts): () => void {
  let unwatchDevice: (() => void) | undefined
  const release = () => {
    unwatchDevice?.()
    unwatchDevice = undefined
  }
  const read = () => {
    isDeviceDark.value = readDeviceDark()
  }
  const stop = watch(
    current,
    (name) => {
      release()
      if (name !== SYSTEM_THEME) return
      read()
      unwatchDevice = watchDeviceScheme(read)
    },
    { immediate: true }
  )
  return () => {
    stop()
    release()
  }
}

/**
 * Writes the name of the page's switch on `<html>`: the chosen one, else the default. While the page follows
 * the device it takes the attribute off (a `'system'` default) or writes `system`, which the CSS follows (a
 * named default).
 */
function writePageAttribute(set: ThemeSetSettings, current: SwitchParts['current']): () => void {
  return watch(
    current,
    (name) => {
      const root = document.documentElement
      const written = readSwitchAttribute(set, name)
      if (written === undefined) root.removeAttribute(set.attribute)
      else root.setAttribute(set.attribute, written)
    },
    { immediate: true }
  )
}

/**
 * Registers the switch `switchKey` of a mounted provider, follows the store, and registers it again when the
 * controlling name changes (when there is none any more it takes the stored choice, as on mount); returns
 * what undoes it on unmount.
 */
function startSwitch(switchKey: string, set: ThemeSetSettings, parts: SwitchParts): () => void {
  const { controlled, stored, element } = parts
  const register = () => {
    const name = controlled.value
    const taken = themeSwitch.register(switchKey, {
      names: set.names,
      storageKey: set.storageKey,
      isSystem: set.defaultTheme === SYSTEM_THEME,
      defaultName: set.defaultTheme,
      canFollow: set.system !== undefined,
      ...(name !== undefined && { controlled: name }),
    })
    if (name === undefined) {
      const target = switchKey === PAGE_SWITCH_KEY ? document.documentElement : element.value
      themeSwitch.adopt(switchKey, target, set.attribute)
    }
    stored.value = themeSwitch.readChosen(switchKey)
    return taken
  }
  let off = register()
  const follow = watch(controlled, () => {
    off()
    off = register()
  })
  const unsubscribe = themeSwitch.subscribe(switchKey, () => {
    stored.value = themeSwitch.readChosen(switchKey)
  })
  // A nested provider renders its own attribute.
  const stop = switchKey === PAGE_SWITCH_KEY ? writePageAttribute(set, parts.current) : undefined
  const leaveDevice = followDevice(parts)
  return () => {
    stop?.()
    leaveDevice()
    follow()
    unsubscribe()
    off()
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
 *   set, keyed by an attribute on `<html>`, and is the switch of the page; a nested one follows that
 *   attribute or, with a `switchKey`, has a switch of its own (its wrapper has the attribute, a script as its
 *   first child sets the stored name before the first paint, and its class has a rule for each name). A
 *   string `theme` is the name to show and controls the provider, and follows it when it changes. The theme below a switch is that of the
 *   name it shows; its view is the default's, so a switch renders no styled component. A provider given
 *   `theme` alone is as it always was.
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
      theme: {
        type: [Object, Function, String] as PropType<ThemeInput<T> | string>,
        default: undefined,
      },
      colorScheme: { type: String as PropType<ColorScheme>, default: undefined },
      as: { type: String, default: 'div' },
      /** Renders no element, no class and no rule: the app puts `themeClass(theme)` on an ancestor, usually `<html>`. */
      isRoot: { type: Boolean, default: false },
      /** One theme for each name: with it the provider has a set of themes instead of `theme`. */
      themes: { type: Object as PropType<Record<string, ThemeInput<T>>>, default: undefined },
      defaultTheme: { type: String, default: undefined },
      switchKey: { type: String, default: undefined },
      colorSchemes: { type: Object as PropType<Record<string, ColorScheme>>, default: undefined },
      // `Boolean` first, so that `<ThemeProvider system>` in a template is true; left out stays undefined.
      system: {
        type: [Boolean, Object] as PropType<SystemOption>,
        default: undefined,
      },
      attribute: { type: String, default: undefined },
      storageKey: { type: String, default: undefined },
      /** The theme choices of the request, from a server that knows them; given to the providers below. */
      choices: { type: Object as PropType<ThemeChoices>, default: undefined },
    },
    setup(props, { attrs, slots }) {
      const cache = injectCache()
      const engine = cache === undefined ? baseEngine : baseEngine.withCache(cache)
      // A provider that hydrates late reads above it what the server rendered, until it has mounted.
      const rendered = inject(keys.rendered, undefined)
      const outer = holdRenderedTheme(inject(keys.theme, null), rendered, 'theme')
      const outerSet = inject(keys.set, noSet)
      // The scope of a provider of another engine (another cache) is not this one's: it starts its own.
      const isSameEngine = inject(keys.engine, null) === engine
      const scope = isSameEngine ? inject(keys.scope, null) : null
      const above = isSameEngine
        ? holdRenderedTheme(inject(keys.nested, null), rendered, 'nested')
        : null
      const isNested = scope !== null && !props.isRoot
      // Every build throws for what cannot be a set; a provider given `theme` alone gets undefined.
      const set = readThemeSet(props as unknown as ThemeSetProps, {
        isOutermost: scope === null && !props.isRoot,
        isRequired: true,
        inheritedDefault: outerSet.value?.defaultTheme,
        inheritedSystem: outerSet.value?.system,
      })
      const defaultName = set && readDefaultName(set)
      const isOutermost = scope === null && !props.isRoot
      // The switch this provider holds: the page's, its own, or none (it follows the switch above).
      const hasSwitch = set !== undefined && (isOutermost || set.switchKey !== undefined)
      const switchKey = readSwitchKey(hasSwitch, isOutermost, set?.switchKey)
      const controlled = computed(() =>
        set !== undefined && typeof props.theme === 'string' ? props.theme : undefined
      )
      const choices = provideChoices({
        choices: props.choices,
        key: switchKey,
        set,
        controlled: controlled.value,
      })
      // The name in the store. On a server and until the provider is mounted it is the choice of the request
      // (undefined without one), so the markup is the server's.
      const stored = ref(choices.given)
      const current = computed(() => controlled.value ?? stored.value)
      const isDeviceDark = ref(false)
      const element = ref<Element | null>(null)
      const readOuter = () => outer?.value ?? engine.givenTheme
      const givens = computed((): Record<string, DeepPartial<T>> => {
        const resolve = (input: unknown) =>
          resolveThemeInput(
            input as ThemeInput<T>,
            readThemeOrEmpty(readOuter()),
            baseEngine.guardTheme
          )
        const { themes } = props
        if (themes === undefined) return { '': resolve(props.theme as ThemeInput<T>) }
        return Object.fromEntries(Object.keys(themes).map((each) => [each, resolve(themes[each])]))
      })
      // The default name's theme: what the view, the nested providers and the engine's shape come from.
      const given = computed(() => givens.value[defaultName ?? ''])
      // The first provider gives the engine the shape of its tokens, before its children are set up. It is
      // not a given base theme: what has no provider above never reads it.
      engine.adoptTheme(given.value as T)
      const merged = computed(() => mergeTheme(readOuter(), given.value))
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
      // The theme that `useTheme()` reads below: that of the name a switch shows, where this provider holds one.
      const readable = computed(() =>
        hasSwitch
          ? mergedByName.value[readShownName(set, current.value, isDeviceDark.value)]
          : merged.value
      )
      // Every theme that the provider above can show, as the switch of this one never mixes with them.
      const inherited = computed((): T[] =>
        outerSet.value === undefined ? [readOuter() as T] : Object.values(outerSet.value.themes)
      )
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
        return createSetWrapper(engine, set, {
          as: props.as,
          givens: givens.value,
          mergedByName: mergedByName.value,
          inherited: inherited.value,
          current: current.value,
        })
      })
      provide(keys.engine, engine)
      provide(keys.theme, readable)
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
      const scopeBelow = isNested ? wrapper : (scope ?? computed(() => null))
      provide(keys.scope, scopeBelow)
      provideRenderedTheme(keys.rendered, hasSwitch || rendered !== undefined, () => ({
        theme: readable.value as T,
        nested: nested.value,
        wrapper: scopeBelow.value,
      }))
      if (scope === null && !props.isRoot) {
        const declare = () =>
          set === undefined
            ? engine.declareRoot(merged.value, props.colorScheme)
            : engine.declareRootSet(set, mergedByName.value)
        const id = declare()
        // A server render has a context of its own: the page's extraction finds its root by this id.
        const context = inject(ssrContextKey, null)
        if (context !== null) recordRenderedRoot(context, id)
        watch([merged, mergedByName, () => props.colorScheme], declare)
      }
      onMounted(() => {
        if (switchKey === undefined || set === undefined) return
        onBeforeUnmount(
          startSwitch(switchKey, set, { controlled, current, stored, isDeviceDark, element })
        )
      })
      // A provider with a switch has a script as its first child, which sets the stored name on the wrapper
      // before the first paint; the wrapper may differ from the server's markup in that attribute only.
      const script =
        set?.switchKey === undefined
          ? undefined
          : h('script', {
              nonce: engine.cache.nonce,
              'data-allow-mismatch': 'attribute',
              innerHTML: themeSwitchScript({ ...set, choices: choices.scriptChoices }),
            })
      return () => {
        const content = slots.default?.()
        if (!isNested) return content
        const attributes = {
          ...wrapper.value.attributes,
          class: wrapper.value.className,
          ref: element,
          ...(script && { 'data-allow-mismatch': 'attribute' }),
        }
        return h(
          props.as,
          mergeProps(attributes, attrs),
          script ? [script, ...(content ?? [])] : content
        )
      }
    },
  }) as unknown as Component<ThemeProviderProps<T> | ThemeSetProviderProps<T>>
}

/** Makes `ThemeScope` and `useThemeClass` over the keys of one style. */
export function createThemeScope<T>(keys: ThemeKeys<T>) {
  /** The wrapper of the nearest nested provider; in a component that hydrates, the one the server rendered first. */
  const injectScope = () =>
    holdRenderedTheme(inject(keys.scope, null), inject(keys.rendered, undefined), 'wrapper')

  /** The class string of the wrapper of the nearest nested provider, reactive; undefined under the outermost provider, or none. Call it in `setup`. */
  const useThemeClass = (): ComputedRef<string | undefined> => {
    const scope = injectScope()
    return computed(() => scope?.value?.className)
  }

  /** Renders the wrapper of the nearest nested provider again around its slot, for content that a teleport puts elsewhere; under the outermost provider, or none, the slot alone. */
  const ThemeScope = defineComponent({
    name: 'ThemeScope',
    setup(_props, { slots }) {
      const scope = injectScope()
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
