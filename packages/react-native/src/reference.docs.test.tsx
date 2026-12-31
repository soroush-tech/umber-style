// The examples of the reference pages (`*.docs.md`) of the React Native binding, one region each.
import { act, render } from '@testing-library/react'
import { Component, createRef } from 'react'
import { Pressable, Text, View } from 'react-native'
import { platform } from '../vitest.react-native'
import { animated } from './animated'
import {
  add,
  alpha,
  apply,
  at,
  CacheProvider,
  configure,
  createCache,
  createStyle,
  deg,
  Direction,
  em,
  ms,
  multiply,
  negate,
  px,
  rem,
  s,
  state,
  turn,
  useMediaQuery,
  useSelectTheme,
  useSwitchTheme,
  type NativeSheetEntry,
  type NativeTheme,
} from './index'

const theme = { palette: { primary: '#1b5fd1' }, space: [0, 4, 8, 16] }
const dark = { palette: { primary: '#8ab4ff' }, space: [0, 4, 8, 16] }
const {
  styled,
  StyleSheet,
  useStyle,
  css,
  ThemeProvider,
  ThemeScope,
  useTheme,
  useThemeClass,
  useStyleValue,
  withStyle,
  withTheme,
  when,
  whenScheme,
  keyframes,
  globalStyles,
  Global,
} = createStyle(theme)

afterEach(() => act(() => platform.resize(400, 800)))

describe('the examples of the React Native reference pages', () => {
  it('configure', () => {
    // ex configure
    configure({ remBase: 16 })
    // end

    expect(rem(1)).toBe(16)
  })

  it('createStyle', () => {
    // ex createStyle
    const { styled } = createStyle(theme, { remBase: 14 })
    const Title = styled(Text)(({ theme }) => ({ color: theme.palette.primary }))
    // end

    expect(render(<Title>Plan</Title>).container.textContent).toBe('Plan')
  })

  it('styled', () => {
    // ex styled
    const Button = styled(Pressable, {
      shouldForwardProp: (prop) => prop !== 'isActive',
    })<{ isActive?: boolean }>({ padding: 8 }, ({ isActive, theme }) => ({
      backgroundColor: isActive ? theme.palette.primary : 'transparent',
      ...at(state('pressed'), { opacity: 0.6 }),
    }))

    const Wide = styled(Button)({ alignSelf: 'stretch' })
    const page = <Wide isActive />
    // end

    expect(() => render(page)).not.toThrow()
  })

  it('StyleSheet', () => {
    // ex StyleSheet
    const sheet = StyleSheet.create((theme) => ({ card: { padding: theme.space[2] } }))
    const plain = StyleSheet.create({ title: { fontSize: 18 } })
    const Box = styled(View)({ borderRadius: 8 })

    function Card() {
      const styles = useStyle(sheet)
      return (
        <Box style={styles.card}>
          <Text {...apply(plain.title)}>Plan</Text>
        </Box>
      )
    }
    // end

    expect(render(<Card />).container.textContent).toBe('Plan')
  })

  it('css', () => {
    // ex css
    const rounded = css({ borderRadius: 8 }, { padding: 16 })
    const Panel = styled(View)({ margin: 0 })

    const page = <Panel style={rounded} />
    // end

    expect(rounded).toEqual({ borderRadius: 8, padding: 16 })
    expect(() => render(page)).not.toThrow()
  })

  it('ThemeProvider', () => {
    // ex ThemeProvider
    function Primary() {
      return <Text>{useTheme().palette.primary}</Text>
    }

    const page = (
      <ThemeProvider theme={theme}>
        <Primary />
        <ThemeProvider theme={{ palette: { primary: '#c2410c' } }}>
          <Primary />
        </ThemeProvider>
      </ThemeProvider>
    )
    // end

    expect(render(page).container.textContent).toBe('#1b5fd1#c2410c')
  })

  it('useSwitchTheme', () => {
    const seen: unknown[] = []
    // ex useSwitchTheme
    function Toggle() {
      const [name, setTheme] = useSwitchTheme<{ light: unknown; dark: unknown }>()
      const [, , names] = useSelectTheme()
      return (
        <Pressable onPress={() => setTheme(name === 'dark' ? 'light' : 'dark')}>
          <Text>
            {name} of {names.join(', ')}
          </Text>
        </Pressable>
      )
    }

    const page = (
      <ThemeProvider themes={{ light: theme, dark }} defaultTheme="light">
        <Toggle />
      </ThemeProvider>
    )
    // end

    seen.push(render(page).container.textContent)
    expect(seen).toEqual(['light of light, dark'])
  })

  it('ThemeScope', () => {
    // ex ThemeScope
    function Menu() {
      return (
        <ThemeScope>
          <Text>{useThemeClass() ?? 'no class'}</Text>
        </ThemeScope>
      )
    }
    // end

    expect(render(<Menu />).container.textContent).toBe('no class')
  })

  it('withTheme', () => {
    // ex withTheme
    const sheet = StyleSheet.create((theme) => ({ card: { padding: theme.space[3] } }))

    interface CardProps {
      title: string
      theme: NativeTheme<typeof theme>
      styles: { card: NativeSheetEntry }
    }

    class Card extends Component<CardProps> {
      render() {
        const { title, theme, styles } = this.props
        return (
          <View style={styles.card}>
            <Text style={{ color: theme.palette.primary }}>{title}</Text>
          </View>
        )
      }
    }

    // The props of Card without theme and styles, its ref, and its statics.
    const ThemedCard = withTheme(withStyle(sheet)(Card))
    // end

    const ref = createRef<Card>()
    expect(render(<ThemedCard title="Plan" ref={ref} />).container.textContent).toBe('Plan')
    expect(ref.current).toBeInstanceOf(Card)
  })

  it('when', () => {
    // ex when
    const Card = styled(View)({
      ...at(when(dark), { borderWidth: 1 }),
      ...at(when('contrast'), { borderWidth: 2 }),
      [whenScheme('dark')]: { elevation: 0 },
    })
    // end

    expect(() => render(<Card />)).not.toThrow()
  })

  it('at', () => {
    // ex at
    const Card = styled(View)({
      opacity: 1,
      ...at(state('pressed'), { opacity: 0.6 }),
      ...at('@media (min-width: 600px)', { padding: 16 }),
    })
    // end

    expect(() => render(<Card />)).not.toThrow()
  })

  it('Global', () => {
    // ex Global
    const fade = keyframes({ from: { opacity: 0 }, to: { opacity: 1 } })
    const base = globalStyles({ body: { margin: 0 } })

    // Nothing is rendered, and nothing is written.
    const page = <Global styles={base} />
    // end

    expect(typeof fade).toBe('string')
    expect(render(page).container.textContent).toBe('')
  })

  it('Direction', () => {
    // ex Direction
    const page = (
      <Direction dir="rtl">
        <Text>Plan</Text>
      </Direction>
    )
    // end

    expect(render(page).container.textContent).toBe('Plan')
  })

  it('useMediaQuery', () => {
    // ex useMediaQuery
    function Layout() {
      const isWide = useMediaQuery('(min-width: 600px)')
      return <Text>{isWide ? 'two columns' : 'one column'}</Text>
    }
    // end

    expect(render(<Layout />).container.textContent).toBe('one column')
  })

  it('useStyleValue', () => {
    // ex useStyleValue
    const Thumb = styled(View)({ position: 'absolute', width: 24, height: 24 })

    function Slider() {
      const [left, setLeft] = useStyleValue(10)
      return (
        <Pressable onPress={() => setLeft((previous) => previous + 5)}>
          <Thumb style={{ left }} />
        </Pressable>
      )
    }
    // end

    expect(() => render(<Slider />)).not.toThrow()
  })

  it('CacheProvider', () => {
    // ex CacheProvider
    const cache = createCache({ key: 'panel' })

    // The children as they are: the cache is not read.
    const page = (
      <CacheProvider value={cache}>
        <Text>Plan</Text>
      </CacheProvider>
    )
    // end

    expect(render(page).container.textContent).toBe('Plan')
  })

  it('add', () => {
    // ex add
    const gap = add(8, 4, 4) // 16
    const half = multiply('50%', 0.5) // '25%'
    const pull = negate(em(0.5)) // '-0.5em'
    // end

    expect([gap, half, pull]).toEqual([16, '25%', '-0.5em'])
  })

  it('alpha', () => {
    // ex alpha
    const shade = alpha('#1b5fd1', 0.5) // 'rgba(27, 95, 209, 0.5)'
    const named = alpha('red', 0.5) // 'red'
    // end

    expect([shade, named]).toEqual(['rgba(27, 95, 209, 0.5)', 'red'])
  })

  it('px', () => {
    // ex px
    const sizes = px(4, 8) // [4, 8]
    const title = rem(1.25) // 20 with the default remBase
    const durations = [ms(200), s(0.2)] // [200, 200]
    const angles = [deg(45), turn(0.25)] // ['45deg', '90deg']
    // end

    expect([sizes, title, durations, angles]).toEqual([[4, 8], 20, [200, 200], ['45deg', '90deg']])
  })

  it('animated', () => {
    // ex animated
    const { styled, keyframes } = createStyle(theme, { animated })
    const pulse = keyframes({ from: { opacity: 0.4 }, to: { opacity: 1 } })
    const Skeleton = styled(View)({ animation: `${pulse} 1s infinite alternate` })
    // end

    expect(() => render(<Skeleton />)).not.toThrow()
  })
})
