import {
  computed,
  onBeforeMount,
  onBeforeUnmount,
  ref,
  useId,
  watch,
  type ComputedRef,
  type Ref,
} from 'vue'
import { useCache } from '@umber-style/vue'
import type { LivePercent } from '@umber-style/core'
import { hashString } from '@umber-style/core/internal'
import { createHostedValue, createScopedAnimate, TOGGLE_OFF_PROPS, TOGGLE_ON_PROPS } from './hosted'
import type { ToggleProps } from './hosted'
import type { AnyStyleValue } from './derivedValue'
import { transformValue } from './derivedValue'
import { inView, type InViewOptions } from './inViewElement'
import { springValue, type SpringValueOptions } from './springValue'
import {
  styleValue,
  type StyleValue,
  type StyleValueCacheOption,
  type StyleValueOptions,
} from './styleValue'

// The core's types that the declarations of this entry name, so a library that depends on this package
// alone can name them too (#108).
export type { Cache, LivePercent, LiveValue } from '@umber-style/core'
export type { ToggleProps } from './hosted'

/**
 * Makes a value for the component with `make`, in `setup`: named from Vue's `useId` (the name a server and
 * a browser agree on), put in the cache of `options.cache` or of the nearest `CacheProvider`, with its rule
 * declared when the component is mounted and the value destroyed after it unmounts.
 */
function useHostedValue<V extends StyleValue<number | string>>(
  options: StyleValueOptions | undefined,
  make: (own: StyleValueOptions) => V
): V {
  const cache = options?.cache ?? useCache()
  const hosted = createHostedValue(
    cache,
    `--${cache.prefix}-value-${hashString(useId() as string)}`,
    options,
    make
  )
  let unmount: (() => void) | undefined
  // Before the component is mounted, so that the elements it renders find the value when their refs are set.
  onBeforeMount(() => {
    unmount = hosted.mount()
  })
  onBeforeUnmount(() => unmount?.())
  return hosted.value
}

/**
 * A value of the component, from `styleValue`, made in `setup`: a number, a percentage as text or CSS
 * text. It is in the cache of the nearest `CacheProvider` or `options.cache`, its variable is named from
 * `useId` so a server render and the browser agree, its rule is declared when the component is mounted,
 * and it is destroyed after the component unmounts. It is not a ref: changing it renders nothing.
 */
export function useMotionValue(initial: number, options?: StyleValueOptions): StyleValue
export function useMotionValue(
  initial: LivePercent,
  options?: StyleValueCacheOption
): StyleValue<LivePercent>
export function useMotionValue(initial: string, options?: StyleValueCacheOption): StyleValue<string>
export function useMotionValue(
  initial: number | string,
  options?: StyleValueOptions
): StyleValue<number | string> {
  return useHostedValue(options, (own) => styleValue(initial as number, own))
}

/**
 * A value that follows `source` (a value, or a number as the first target) with a spring, as
 * `springValue` does, made in `setup` and hosted as `useMotionValue` is.
 */
export function useSpringValue(
  source: AnyStyleValue | number,
  options: SpringValueOptions
): StyleValue {
  return useHostedValue(options, (own) => springValue(source, { ...options, ...own }))
}

/**
 * A value worked out of other values, as `transformValue` does, made in `setup` and hosted as
 * `useMotionValue` is. `compute` reads values with `get()`; a ref it reads is not tracked.
 */
export function useTransformValue(compute: () => number, options?: StyleValueOptions): StyleValue
export function useTransformValue(
  compute: () => string,
  options?: StyleValueCacheOption
): StyleValue<string>
export function useTransformValue(
  compute: () => number | string,
  options?: StyleValueOptions
): StyleValue<number | string> {
  return useHostedValue(options, (own) => transformValue(compute as () => number, own))
}

/**
 * Whether the element of `target` is in view, as a ref: false until it comes into view, and again when it
 * leaves. `target` is a template ref (or a getter); it listens once the element is there, stops when the
 * element goes or the component unmounts. On a server, and where there is no `IntersectionObserver`, it
 * stays false.
 */
export function useInView(
  target: Ref<Element | null | undefined> | (() => Element | null | undefined),
  options?: InViewOptions
): Ref<boolean> {
  const isInView = ref(false)
  watch(
    target,
    (element, _before, onCleanup) => {
      if (element === null || element === undefined) return
      onCleanup(
        inView(
          element,
          () => {
            isInView.value = true
            return () => {
              isInView.value = false
            }
          },
          options
        )
      )
    },
    { flush: 'post', immediate: true }
  )
  return isInView
}

/**
 * Whether it is on, a function that flips it, and the props that put it on an element, `v-bind="props"`:
 * `data-on` while it is on, so the block of `on('toggle')` applies, and none while it is off. It writes no
 * `style`.
 */
export function useToggle(
  isOnAtFirst = false
): [Ref<boolean>, () => void, ComputedRef<ToggleProps>] {
  const isOn = ref(isOnAtFirst)
  return [
    isOn,
    () => {
      isOn.value = !isOn.value
    },
    computed(() => (isOn.value ? TOGGLE_ON_PROPS : TOGGLE_OFF_PROPS)),
  ]
}

/**
 * The `animate` of the component, called in `setup`: the same function, and each animation it starts is
 * stopped when the component unmounts.
 */
export function useAnimate(): ReturnType<typeof createScopedAnimate>['animate'] {
  const scoped = createScopedAnimate()
  onBeforeUnmount(scoped.stopAll)
  return scoped.animate
}
