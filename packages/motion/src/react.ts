'use client'

import { useCallback, useEffect, useId, useInsertionEffect, useState, type RefObject } from 'react'
import { useCache } from '@umber-style/react'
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
 * Makes a value for the component with `make`: named from `useId` (the name a server and a browser agree
 * on), put in the cache of `options.cache` or of the nearest `CacheProvider`, made once, with its rule
 * declared while the component is mounted and the value destroyed after it unmounts.
 */
function useHostedValue<V extends StyleValue<number | string>>(
  options: StyleValueOptions | undefined,
  make: (own: StyleValueOptions) => V
): V {
  const id = useId()
  const provided = useCache()
  const cache = options?.cache ?? provided
  const [hosted] = useState(() =>
    createHostedValue(cache, `--${cache.prefix}-value-${hashString(id)}`, options, make)
  )
  useInsertionEffect(hosted.mount, [hosted])
  return hosted.value
}

/**
 * A value of the component, from `styleValue`, made once: a number, a percentage as text or CSS text
 * (the first argument is read at the first render only). It is in the cache of the nearest `CacheProvider`
 * or `options.cache`, its variable is named from `useId` so a server render and the browser agree, its
 * rule is declared while the component is mounted, and it is destroyed after the component unmounts.
 * Changing it renders nothing.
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
 * `springValue` does, made once for the component and hosted as `useMotionValue` is. The source and the
 * options are read at the first render only.
 */
export function useSpringValue(
  source: AnyStyleValue | number,
  options: SpringValueOptions
): StyleValue {
  return useHostedValue(options, (own) => springValue(source, { ...options, ...own }))
}

/**
 * A value worked out of other values, as `transformValue` does, made once for the component and hosted
 * as `useMotionValue` is. `compute` is read at the first render only: it must read values with `get()`,
 * not props or state, which it would see as they were then.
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
 * Whether the element of `ref` is in view, as state: false until it comes into view, and again when it
 * leaves. It listens from the first commit (`inView`), and stops when the component unmounts or an option
 * changes. On a server, and where there is no `IntersectionObserver`, it stays false.
 */
export function useInView(ref: RefObject<Element | null>, options?: InViewOptions): boolean {
  const [isInView, setIsInView] = useState(false)
  const root = options?.root
  const margin = options?.margin
  const amount = options?.amount
  useEffect(() => {
    const element = ref.current
    if (element === null) return undefined
    return inView(
      element,
      () => {
        setIsInView(true)
        return () => setIsInView(false)
      },
      { root, margin, amount }
    )
  }, [ref, root, margin, amount])
  return isInView
}

/**
 * Whether it is on, a function that flips it, and the props that put it on an element: `data-on` while it
 * is on, so the block of `on('toggle')` applies, and none while it is off. It writes no `style`.
 */
export function useToggle(isOnAtFirst = false): [boolean, () => void, ToggleProps] {
  const [isOn, setIsOn] = useState(isOnAtFirst)
  const toggle = useCallback(() => setIsOn((previous) => !previous), [])
  return [isOn, toggle, isOn ? TOGGLE_ON_PROPS : TOGGLE_OFF_PROPS]
}

/**
 * The `animate` of the component: the same function, and each animation it starts is stopped when the
 * component unmounts. The function is the same for the life of the component.
 */
export function useAnimate(): ReturnType<typeof createScopedAnimate>['animate'] {
  const [scoped] = useState(createScopedAnimate)
  useEffect(() => scoped.stopAll, [scoped])
  return scoped.animate
}
