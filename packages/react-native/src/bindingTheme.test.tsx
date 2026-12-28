import { render } from '@testing-library/react'
import { createElement } from 'react'
import { expectTypeOf } from 'vitest'
import type { Theme as CoreTheme } from '@umber-style/core'
import { createDefaultStyle, type NativeTheme, type Theme } from '@umber-style/react-native'

const light = { palette: { primary: '#0000ff' }, space: [0, 4] }
type AppTheme = typeof light

// The theme of the React Native binding alone: the core's is left as it is (#387).
declare module '@umber-style/react-native' {
  interface Theme extends AppTheme {}
}

describe('the theme type of the React Native binding', () => {
  it('types every API of the default style, and leaves the core theme alone', () => {
    const style = createDefaultStyle()
    const { styled, ThemeProvider, useTheme, StyleSheet, withTheme, when, themeClass } = style
    const View = (props: Record<string, unknown>) => createElement('view', { id: props.id })

    expectTypeOf<CoreTheme>().not.toHaveProperty('palette')
    expectTypeOf<Theme['palette']>().toEqualTypeOf<AppTheme['palette']>()
    expectTypeOf<ReturnType<typeof useTheme>>().toEqualTypeOf<NativeTheme<Theme>>()
    expectTypeOf<ReturnType<typeof useTheme>['palette']['primary']>().toEqualTypeOf<string>()
    expectTypeOf<Parameters<typeof style.configure>[0]['serverTheme']>().toEqualTypeOf<
      Theme | undefined
    >()

    const Box = styled(View)(({ theme }) => {
      expectTypeOf(theme.palette.primary).toEqualTypeOf<string>()
      expectTypeOf(theme.space).toEqualTypeOf<number[]>()
      return { padding: theme.space[1] }
    })
    StyleSheet.create((theme) => {
      expectTypeOf(theme.palette.primary).toEqualTypeOf<string>()
      return { box: { backgroundColor: theme.palette.primary } }
    })
    const Probe = (props: { theme: NativeTheme<Theme> }) => <>{props.theme.palette.primary}</>
    withTheme(Probe)
    const reject = () => {
      // @ts-expect-error a colour is text
      when({ palette: { primary: 1 } })
      // @ts-expect-error a colour is text
      themeClass({ palette: { primary: 1 } })
      // @ts-expect-error a colour is text
      return <ThemeProvider theme={{ palette: { primary: 1 } }} />
    }
    expect(reject).toBeTypeOf('function')

    const { container } = render(
      <ThemeProvider theme={light}>
        <Box id="a" />
      </ThemeProvider>
    )
    expect(container.querySelector('view')?.id).toBe('a')
  })
})
