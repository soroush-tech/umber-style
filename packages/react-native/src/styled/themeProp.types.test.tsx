// The props of a styled component whose function style annotates `theme` on React Native (#294): the
// component reads the theme of its provider, so the annotation asks no `theme` of an element.
// `pnpm typecheck` compiles this file; the run checks which theme the style reads.
import { render } from '@testing-library/react'
import { createElement } from 'react'
import { expectTypeOf } from 'vitest'
import { createStyle } from '../style'
import type { StyledComponent } from '../types'

const theme = { zOrder: { drawer: 5 } }
type Theme = typeof theme

const { styled } = createStyle(theme)

/** A stand-in for a native view: it records the style that reaches it. */
const seen: unknown[] = []
function View(props: { style?: object; testID?: string }) {
  seen.push(props.style)
  return createElement('view')
}

describe('a style function that annotates theme', () => {
  it('asks no theme of an element, and reads that of the styling', () => {
    const Layer = styled(View)(({ theme, anchor }: { theme: Theme; anchor: 'left' | 'right' }) => ({
      zIndex: theme.zOrder.drawer,
      flexDirection: anchor === 'left' ? 'row' : 'column',
    }))

    render(<Layer anchor="left" />)
    expect(JSON.stringify(seen.at(-1))).toContain('"zIndex":5')
    // @ts-expect-error: the props that the style names are still required
    expectTypeOf(<Layer />).toBeObject()
  })

  it('keeps the members of a union of props', () => {
    type Props = { theme: Theme } & (
      | { kind: 'dot'; size: number }
      | { kind: 'bar'; length: number }
    )
    const Mark = styled(View)<Props>((props) => ({
      width: props.kind === 'dot' ? props.size : props.length,
    }))

    render(<Mark kind="dot" size={4} />)
    render(<Mark kind="bar" length={8} />)
    // @ts-expect-error: a bar takes no size
    expectTypeOf(<Mark kind="bar" size={4} />).toBeObject()
  })

  it('still takes a theme that a caller passes, which changes nothing', () => {
    const Layer = styled(View)((props: { theme: Theme; top: number }) => ({
      top: props.top,
      zIndex: props.theme.zOrder.drawer,
    }))

    render(<Layer top={1} theme={{ zOrder: { drawer: 9 } }} />)
    expect(JSON.stringify(seen.at(-1))).toContain('"zIndex":5')
  })
})

// A wrapper of `styled` that is generic over the props of the component keeps their type.
export const boxOf = <P extends object>(): StyledComponent<typeof View, P> => styled(View)<P>({})
