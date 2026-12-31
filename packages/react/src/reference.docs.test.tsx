// The examples of the reference pages (`*.docs.md`) of the React binding, one region each.
import { createCache } from '@umber-style/cache'
import { createEngine } from '@umber-style/core'
import { act, render, screen } from '@testing-library/react'
import { createPortal } from 'react-dom'
import {
  at,
  bindEngine,
  CacheProvider,
  configure,
  createStyle,
  Direction,
  getEngine,
  ThemeScript,
  useMediaQuery,
  useSelectTheme,
  useSwitchTheme,
} from './index'

const theme = { palette: { primary: '#1b5fd1' }, space: [0, 4, 8] }
const dark = { palette: { primary: '#8ab4ff' }, space: [0, 4, 8] }

describe('the examples of the reference pages of the React binding', () => {
  it('configure', () => {
    // #region configure
    configure({ prefix: 'app', hasLabels: false })

    const { prefix } = getEngine().cache // 'app'
    // #endregion
    expect(prefix).toBe('app')
  })

  it('createStyle and bindEngine', () => {
    // #region create
    const { styled, engine } = createStyle(theme, { prefix: 'doc' })
    const Title = styled.h1(({ theme }) => ({ color: theme.palette.primary }))

    const engineOfMine = createEngine(theme, { prefix: 'mine' })
    const mine = bindEngine(engineOfMine)
    // #endregion
    render(<Title>Plan</Title>)
    expect(engine.cache.prefix).toBe('doc')
    expect(mine.engine).toBe(engineOfMine)
  })

  it('styled', () => {
    const { styled } = createStyle(theme, { prefix: 'styled' })
    // #region styled
    const Button = styled('button', {
      label: 'button',
      shouldForwardProp: (prop) => prop !== 'isActive',
    })<{ isActive?: boolean }>({ padding: 8 }, ({ isActive, theme }) => ({
      color: isActive ? theme.palette.primary : 'inherit',
    }))

    const Link = styled(Button)({ textDecoration: 'underline' })
    const page = (
      <Link as="a" href="/plan" isActive>
        Plan
      </Link>
    )
    // #endregion
    render(page)
    expect(screen.getByText('Plan').tagName).toBe('A')
    expect(screen.getByText('Plan').hasAttribute('isactive')).toBe(false)
  })

  it('sheets', () => {
    const { StyleSheet, useStyle, apply, styled } = createStyle(theme, { prefix: 'sheets' })
    // #region sheets
    const sheet = StyleSheet.create((theme) => ({ card: { padding: theme.space[2] } }))
    const plain = StyleSheet.create({ title: { fontSize: 18 } })
    const Box = styled.div({ borderRadius: 8 })

    function Card() {
      const styles = useStyle(sheet)
      return (
        <Box style={styles.card}>
          <h2 {...apply(plain.title)}>Plan</h2>
        </Box>
      )
    }
    // #endregion
    render(<Card />)
    expect(screen.getByText('Plan').className).toBe(plain.title.className)
  })

  it('css', () => {
    const { css, styled } = createStyle(theme, { prefix: 'css-doc' })
    // #region css
    const rounded = css({ borderRadius: 8 }, { padding: 16 })
    const Panel = styled.div({ margin: 0 })

    const page = <Panel style={rounded}>Plan</Panel>
    // #endregion
    render(page)
    expect(rounded.styles).toBe('border-radius:8px;padding:16px;')
  })

  it('ThemeProvider and useTheme', () => {
    const { ThemeProvider, useTheme } = createStyle(theme, { prefix: 'provider' })
    // #region provider
    function Primary() {
      return <p>{useTheme().palette.primary}</p>
    }

    const page = (
      <ThemeProvider theme={theme}>
        <Primary />
        <ThemeProvider theme={{ palette: { primary: '#c2410c' } }}>
          <Primary />
        </ThemeProvider>
      </ThemeProvider>
    )
    // #endregion
    const { container } = render(page)
    expect(container.textContent).toBe('#1b5fd1#c2410c')
  })

  it('a theme switch', () => {
    const { ThemeProvider } = createStyle(theme, { prefix: 'switch' })
    // #region switch
    function Picker() {
      const [current, setTheme, names] = useSelectTheme()
      return (
        <select value={current} onChange={(event) => setTheme(event.target.value)}>
          {names.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      )
    }

    function Toggle() {
      const [name, setTheme] = useSwitchTheme<{ light: unknown; dark: unknown }>()
      return <button onClick={() => setTheme(name === 'dark' ? 'light' : 'dark')}>{name}</button>
    }

    const page = (
      <ThemeProvider themes={{ light: theme, dark }} defaultTheme="light">
        <Picker />
        <Toggle />
      </ThemeProvider>
    )
    // #endregion
    render(page)
    act(() => screen.getByRole('button').click())
    expect(screen.getByRole('button').textContent).toBe('dark')
  })

  it('ThemeScope', () => {
    const { ThemeProvider, ThemeScope, useThemeClass } = createStyle(theme, { prefix: 'scope' })
    // #region scope
    function Menu() {
      return createPortal(
        <ThemeScope>
          <menu>Save</menu>
        </ThemeScope>,
        document.body
      )
    }

    function Name() {
      return <code>{useThemeClass()}</code>
    }

    const page = (
      <ThemeProvider theme={theme}>
        <ThemeProvider theme={dark}>
          <Menu />
          <Name />
        </ThemeProvider>
      </ThemeProvider>
    )
    // #endregion
    const { container } = render(page)
    const wrapper = screen.getByText('Save').parentElement!
    expect(wrapper.className).toBe(container.querySelector('code')!.textContent)
  })

  it('ThemeScript', () => {
    // #region script
    const head = <ThemeScript names={['light', 'dark']} system nonce="r4nd0m" />
    // #endregion
    const { container } = render(head)
    expect(container.querySelector('script')!.getAttribute('nonce')).toBe('r4nd0m')
  })

  it('when and whenScheme', () => {
    const { styled, when, whenScheme } = createStyle(theme, { prefix: 'when' })
    // #region when
    const Card = styled.div({
      ...at(when(dark), { borderWidth: 1 }),
      ...at(when('contrast'), { borderWidth: 2 }),
      ...at(whenScheme('dark'), { boxShadow: 'none' }),
    })
    // #endregion
    render(<Card>Plan</Card>)
    expect(screen.getByText('Plan').className).toMatch(/^when-/)
  })

  it('Global', () => {
    const { Global, keyframes, globalStyles } = createStyle(theme, { prefix: 'global' })
    // #region global
    const fade = keyframes({ from: { opacity: 0 }, to: { opacity: 1 } })
    const base = globalStyles((theme) => ({
      body: { color: theme.palette.primary, animation: `${fade} 1s` },
    }))

    const page = <Global styles={base} />
    // #endregion
    const view = render(page)
    expect(document.head.textContent).toContain(fade)
    view.unmount()
  })

  it('Direction', () => {
    // #region direction
    const page = (
      <Direction dir="rtl">
        <p>Plan</p>
      </Direction>
    )
    // #endregion
    render(page)
    expect(screen.getByText('Plan').parentElement!.getAttribute('dir')).toBe('rtl')
  })

  it('useMediaQuery', () => {
    window.matchMedia = () =>
      ({ matches: true, addEventListener() {}, removeEventListener() {} }) as never
    // #region media
    function Layout() {
      const isWide = useMediaQuery('(min-width: 600px)')
      return <p>{isWide ? 'two columns' : 'one column'}</p>
    }
    // #endregion
    render(<Layout />)
    expect(screen.getByText('two columns')).toBeTruthy()
  })

  it('useStyleValue', () => {
    const { styled, useStyleValue } = createStyle(theme, { prefix: 'value' })
    // #region value
    const Bar = styled.button<{ width: unknown }>(({ width }) => ({ width: `${width}` }))

    function Progress() {
      const [width, setWidth] = useStyleValue('10%')
      return (
        <Bar width={width} onClick={() => setWidth((now) => parseFloat(now) + 10)}>
          grow
        </Bar>
      )
    }
    // #endregion
    render(<Progress />)
    act(() => screen.getByRole('button').click())
    expect(screen.getByRole('button')).toBeTruthy()
  })

  it('CacheProvider and useCache', () => {
    const { styled, useCache } = createStyle(theme, { prefix: 'cached' })
    // #region cache
    const cache = createCache({ key: 'panel' })
    const Label = styled.span({ fontWeight: 700 })

    function Prefix() {
      return <code>{useCache().prefix}</code>
    }

    const page = (
      <CacheProvider value={cache}>
        <Label>Plan</Label>
        <Prefix />
      </CacheProvider>
    )
    // #endregion
    render(page)
    expect(screen.getByText('Plan').className).toMatch(/^panel-/)
    expect(screen.getByText('panel')).toBeTruthy()
  })
})
