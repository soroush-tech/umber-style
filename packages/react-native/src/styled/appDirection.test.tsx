// An app that is right to left as a whole, and no `Direction` in it: the direction is that of the app.
import { render, renderHook } from '@testing-library/react'
import { createElement } from 'react'
import { TextInput } from 'react-native'
import { keyframes } from '@umber-style/core'
import { dir, keep, rtl } from '@umber-style/rtl'
import { animated } from '../animated'
import { createDefaultStyle } from '../style'
import { Direction } from './Direction'

vi.mock('react-native', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  I18nManager: { isRTL: true },
}))

type Style = Record<string, unknown>

function setup(hasPlugin: boolean) {
  const native = createDefaultStyle()
  native.configure(hasPlugin ? { animated, plugins: [rtl()] } : { animated })
  /** What the platform is given for `style`, in the styles of a component. */
  const read = (style: Style, direction?: 'ltr' | 'rtl') => {
    let given: unknown[] = []
    const View = (props: { style: unknown[] }) => {
      given = props.style
      return createElement('view')
    }
    const Box = native.styled(View as never)(style as never)
    const box = createElement(Box as never)
    render(direction === undefined ? box : <Direction dir={direction}>{box}</Direction>)
    return Object.assign({}, ...given) as Style
  }
  return { native, read }
}

const styles = () => ({
  marginLeft: 8,
  paddingLeft: keep(4),
  borderRightWidth: dir({ ltr: 1, rtl: 2 }),
  transform: [{ translateX: 30 }],
})

describe('an app that is right to left, with no Direction', () => {
  it('mirrors with rtl(), and keep() and dir() stay on the side that is written', () => {
    expect(setup(true).read(styles())).toEqual({
      marginStart: 8,
      paddingEnd: 4,
      borderStartWidth: 2,
      transform: [{ translateX: -30 }],
    })
  })

  it.each([true, false])(
    'runs steps of dir() and keep() as they are written (rtl(): %s)',
    (has) => {
      const wave = keyframes({
        from: { transform: dir({ ltr: 'translateX(-9px)', rtl: 'translateX(9px)' }) },
        to: { transform: keep('translateX(5px)') },
      })
      const { animationName } = setup(has).read({ animationName: wave, animationDuration: '1s' })
      expect((animationName as { cssRules: object }).cssRules).toEqual({
        '0%': { transform: 'translateX(9px)' },
        '100%': { transform: 'translateX(5px)' },
      })
    }
  )

  it('gives the same as inside a right-to-left Direction', () => {
    const { read } = setup(true)
    expect(read(styles())).toEqual(read(styles(), 'rtl'))
  })

  it('leaves a left-to-right Direction as it is written', () => {
    expect(setup(true).read(styles(), 'ltr')).toEqual({
      marginLeft: 8,
      paddingLeft: 4,
      borderRightWidth: 1,
      transform: [{ translateX: 30 }],
    })
  })

  it('leaves the sides and the transforms to the platform without rtl(), and dir() gives its rtl side', () => {
    expect(setup(false).read(styles())).toEqual({
      marginLeft: 8,
      paddingLeft: 4,
      borderRightWidth: 2,
      transform: [{ translateX: 30 }],
    })
  })

  it('gives the entries of useStyle for the direction of the app', () => {
    const { native } = setup(true)
    const sheet = native.StyleSheet.create({ box: { left: 8 } as never })
    const { result } = renderHook(() => native.useStyle(sheet))
    expect(result.current.box).toEqual({ start: 8 })
  })

  it('flips the textAlign of a TextInput', () => {
    const { native } = setup(true)
    const Field = native.styled(TextInput)({ textAlign: 'left' })
    const { getByTestId } = render(<Field testID="field" />)
    expect(getByTestId('field').dataset.style).toContain('"textAlign":"right"')
  })
})
