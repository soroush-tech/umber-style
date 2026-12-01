import { render } from '@testing-library/react'
import { createElement } from 'react'
import { readThemedSource } from '@umber-style/core/internal'
import { createDefaultStyle } from './defaultStyle'
import { resetForTests } from '../testing'

// The shape of the theme that these tests give the default style.
declare module '@umber-style/core' {
  interface Theme {
    palette: { primary: string }
    space: { small: number }
  }
}

const light = { palette: { primary: '#0000ff' }, space: { small: 4 } }
const other = { palette: { primary: '#ff0000' }, space: { small: 8 } }

type Props = Record<string, unknown>

/** A stand-in for a native component: it records the props it gets. */
function createStandIn() {
  const calls: Props[] = []
  const View = (props: Props) => {
    calls.push(props)
    return createElement('view')
  }
  return { View, calls }
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})

describe('a module that defines before configure, on React Native', () => {
  it('defines components, sheets, css and wrappers, then configures and renders', () => {
    const style = createDefaultStyle()
    const { View, calls } = createStandIn()
    const Plain = style.styled(View)({ margin: 1 })
    const Dynamic = style.styled(View)(({ theme }) => ({ padding: theme.space.small }))
    const objects = style.StyleSheet.create({ box: { margin: 2 } })
    const themed = style.StyleSheet.create((theme) => ({ box: { padding: theme.space.small } }))
    const Handled = style.styled(View)({ margin: 3 })
    const entry = style.css({ opacity: 0.5 })
    const Probe = ({ theme }: { theme?: typeof light }) => <i>{theme?.palette.primary}</i>
    const WithTheme = style.withTheme(Probe)
    const Plain2 = ({ styles }: { styles?: { box: unknown } }) => <b>{typeof styles?.box}</b>
    const WithStyle = style.withStyle(objects)(Plain2)
    expect(readThemedSource(themed.box)?.key).toBe('box')

    // None of it bound the default style: configure still takes its options.
    style.configure({ serverTheme: light, remBase: 20 })

    const { container } = render(
      <>
        <Plain />
        <Dynamic />
        <Handled style={[themed.box, entry]} />
        <WithTheme />
        <WithStyle />
      </>
    )
    expect(calls.map((call) => call.style)).toEqual([
      [{ margin: 1 }],
      [{ padding: 4 }],
      [{ margin: 3 }, { padding: 4 }, { opacity: 0.5 }],
    ])
    expect(container.innerHTML).toContain('<i>#0000ff</i>')
    expect(container.innerHTML).toContain('<b>object</b>')
  })

  it('throws at once for a tag name, as before', () => {
    const style = createDefaultStyle()
    expect(() => style.styled('div' as never)).toThrow(TypeError)
  })
})

describe('a wrapper of a definition, on React Native', () => {
  it('leaves configure open: a component made by styled has no statics to read, and styling it again binds nothing', () => {
    const style = createDefaultStyle()
    const { View, calls } = createStandIn()
    const Root = style.styled(View)({ margin: 1 })
    const Wrapper = Object.assign(() => null, { toString: () => String(Root) })
    const Over = style.styled(Wrapper as never)({ padding: 1 })
    const Further = style.styled(Over as never)({ opacity: 1 })
    expect(Object.keys(Root)).toEqual([])
    style.configure({ serverTheme: light })
    render(createElement(Further as never))
    expect(calls).toEqual([])
  })
})

describe('configure once, on React Native', () => {
  it('does nothing for the same options by value, and keeps the first options for other ones in production', () => {
    vi.stubEnv('NODE_ENV', 'production')
    const style = createDefaultStyle()
    style.configure({ serverTheme: light, remBase: 20 })
    style.configure({ serverTheme: structuredClone(light), remBase: 20 })
    const Probe = () => <i>{style.useTheme().palette.primary}</i>
    render(<Probe />)
    expect(() => style.configure({ serverTheme: other })).not.toThrow()
    expect(render(<Probe />).container.textContent).toBe(light.palette.primary)
  })

  it('replaces the options with a warning in development, and binds again so that components apply them', () => {
    vi.stubEnv('NODE_ENV', 'development')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const style = createDefaultStyle()
    const { View, calls } = createStandIn()
    const Box = style.styled(View)(({ theme }) => ({ padding: theme.space.small }))
    style.configure({ serverTheme: light })
    render(<Box />)
    style.configure({ serverTheme: other })
    render(<Box />)
    expect(warn).toHaveBeenCalledTimes(1)
    expect(calls.map((call) => call.style)).toEqual([[{ padding: 4 }], [{ padding: 8 }]])
  })
})

describe('serverTheme and theme on React Native', () => {
  it('reads serverTheme as the base theme, theme as its deprecated alias, and serverTheme when both are given', () => {
    vi.stubEnv('NODE_ENV', 'development')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const read = (options: { serverTheme?: typeof light; theme?: typeof light }) => {
      resetForTests()
      const style = createDefaultStyle()
      style.configure(options)
      const seen: unknown[] = []
      const Probe = () => {
        seen.push(style.useTheme())
        return null
      }
      render(<Probe />)
      return seen[0]
    }
    expect(read({ serverTheme: light })).toMatchObject(light)
    expect(read({ theme: other })).toMatchObject(other)
    expect(warn).not.toHaveBeenCalled()
    expect(read({ serverTheme: light, theme: other })).toMatchObject(light)
    expect(warn).toHaveBeenCalledTimes(1)
  })
})
