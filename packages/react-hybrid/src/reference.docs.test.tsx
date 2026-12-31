// The examples of the reference pages (`*.docs.md`) of the hybrid entry, one region each. They run on the web.
import { render } from '@testing-library/react'
import { View } from 'react-native'
import { add, alpha, at, createStyle, px, rem, state } from '@umber-style/react-hybrid'

const theme = { palette: { primary: '#1b5fd1' }, space: px(0, 4, 8, 16) }

describe('the examples of the hybrid reference pages', () => {
  it('createStyle', () => {
    // ex createStyle
    const { styled, ThemeProvider } = createStyle(theme)
    const Box = styled(View)(({ theme }) => ({ padding: theme.space[2] }))

    const page = (
      <ThemeProvider theme={theme}>
        <Box />
      </ThemeProvider>
    )
    // end

    expect(() => render(page)).not.toThrow()
  })

  it('styled', () => {
    const { styled } = createStyle(theme)
    // ex styled
    const Card = styled(View)({
      borderRadius: 8,
      ...at(state('pressed'), { opacity: 0.6 }),
      web: { cursor: 'pointer' },
      native: { elevation: 2 },
    })
    // end

    expect(() => render(<Card />)).not.toThrow()
  })

  it('add', () => {
    // ex add
    const gap = add(8, 4) // 12 on React Native, calc(8px + 4px) on the web
    const title = rem(1.25) // 20 on React Native, '1.25rem' on the web
    const shade = alpha('#1b5fd1', 0.5) // rgba() on React Native, a color mix on the web
    // end

    expect(String(title)).toBe('1.25rem')
    expect(gap).toBeTruthy()
    expect(shade).toBeTruthy()
  })
})
