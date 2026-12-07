import type { Cache } from '@umber-style/core'
import type { AnimateControls } from './animateOptions'
import { animate } from './animate'
import { TOGGLE_ATTRIBUTE } from './trigger'
import {
  VALUE_HOST,
  type HostedValueOptions,
  type StyleValue,
  type StyleValueOptions,
  type ValueHost,
} from './styleValue'

/** A value made for a component, and what ties its rule to the component's life. */
export interface HostedValue<V> {
  readonly value: V
  /** Declares the rule of the value, and returns what ends the mount: the rule is removed at once, the value itself when no mount follows. */
  mount(): () => void
}

/**
 * Makes a value for a component of a framework with `make`, which is given the options that put it in
 * `cache` under the variable `name` with no rule yet. The hook calls `mount` when the component mounts
 * (an effect, `onMounted`) and the function it returns when it unmounts.
 *
 * The value is destroyed after the unmount, in a microtask, and only if nothing has mounted it again by
 * then: React's strict mode unmounts and mounts a component at once, and its value must survive that.
 */
export function createHostedValue<V extends StyleValue<number | string>>(
  cache: Cache,
  name: string,
  options: StyleValueOptions | undefined,
  make: (options: StyleValueOptions) => V
): HostedValue<V> {
  const host: ValueHost = { name }
  const value = make({ ...options, cache, [VALUE_HOST]: host } as HostedValueOptions)
  let mounts = 0
  return {
    value,
    mount() {
      mounts++
      const unmount = (host.mount as () => () => void)()
      return () => {
        unmount()
        mounts--
        queueMicrotask(() => {
          if (mounts === 0) value.destroy()
        })
      }
    },
  }
}

/** The `animate` of a component, and what stops the animations it started. */
export interface ScopedAnimate {
  readonly animate: typeof animate
  /** Stops every animation that `animate` started and that is still running. */
  stopAll(): void
}

/** Makes an `animate` that remembers its controls, so that the component can stop them all when it unmounts. */
export function createScopedAnimate(): ScopedAnimate {
  const running = new Set<AnimateControls>()
  const scoped = (...args: unknown[]): AnimateControls => {
    const controls = (animate as (...given: unknown[]) => AnimateControls)(...args)
    running.add(controls)
    void controls.finished.then(() => running.delete(controls))
    return controls
  }
  return {
    animate: scoped as typeof animate,
    stopAll() {
      for (const controls of [...running]) controls.stop()
      running.clear()
    },
  }
}

/** The props that an element takes to be on: `data-on`, which the block of `on('toggle')` reads. An element that is off takes none. */
export interface ToggleProps {
  readonly 'data-on'?: ''
}

/** The props of an element that is on, the same object every time. */
export const TOGGLE_ON_PROPS: ToggleProps = Object.freeze({ [TOGGLE_ATTRIBUTE]: '' } as const)

/** The props of an element that is off: none, the same object every time. */
export const TOGGLE_OFF_PROPS: ToggleProps = Object.freeze({})
