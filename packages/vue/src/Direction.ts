import { defineComponent, h, type PropType } from 'vue'
import type { Styled, Theme, ThemeRefs } from './types'

/** The props of `Direction`. */
export interface DirectionProps {
  /** The direction of what it holds: the `dir` attribute of its wrapper. */
  readonly dir: 'ltr' | 'rtl'
}

/**
 * `Direction` over the `styled` of a default style: what its slot holds in one direction
 * (`<Direction dir="ltr">` in a right-to-left page, or around the whole app), as a wrapper with `dir`,
 * which the classes that `rtl()` writes read through `:dir()`. It provides nothing.
 */
export function createDirection(styled: Styled<ThemeRefs<Theme>>) {
  // A `div` whose class of the default style has `display: contents`, so it takes no space.
  const Wrapper = styled('div', { name: 'Direction' })({ display: 'contents' })
  return defineComponent({
    name: 'Direction',
    props: {
      /** The direction of what it holds: the `dir` attribute of its wrapper. */
      dir: { type: String as PropType<DirectionProps['dir']>, required: true },
    },
    setup(props, { slots }) {
      return () => h(Wrapper, { dir: props.dir }, slots)
    },
  })
}
