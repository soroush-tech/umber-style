import { defineComponent, h, type PropType } from 'vue'
import { styled } from '@umber-style/vue'

/** The wrapper: a `div` whose class of the default style has `display: contents`, so it takes no space. */
const Wrapper = styled('div', { name: 'Direction' })({ display: 'contents' })

/**
 * What its slot holds in one direction (`<Direction dir="ltr">` in a right-to-left page, or around the
 * whole app): a wrapper with `dir`, which the classes that `rtl()` writes read through `:dir()`. It
 * provides nothing.
 */
export const Direction = defineComponent({
  name: 'Direction',
  props: {
    /** The direction of what it holds: the `dir` attribute of its wrapper. */
    dir: { type: String as PropType<'ltr' | 'rtl'>, required: true },
  },
  setup(props, { slots }) {
    return () => h(Wrapper, { dir: props.dir }, slots)
  },
})
