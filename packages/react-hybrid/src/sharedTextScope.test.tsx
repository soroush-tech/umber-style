import { render, screen } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { Text, View } from 'react-native'
import { createCache, createMemorySheet } from '@umber-style/core'
import { createStyle as createWebStyle } from './index'
import { createStyle as createNativeStyle } from '@umber-style/react-native'

const theme = { palette: { primary: '#0000ff' }, space: [0, 4, 8] }

/** A styled component as the one source uses it: it takes children. */
type Part = (props: { testID?: string; children?: ReactNode }) => ReactNode

/** The one source: a container that names a colour and a size, and a text inside it that names nothing. */
function createCard(
  binding: ReturnType<typeof createWebStyle<typeof theme>>,
  Container: string | ((props: Record<string, unknown>) => unknown),
  Label: string | ((props: Record<string, unknown>) => unknown)
) {
  const Box = binding.styled(Container as never)(({ theme: refs }) => ({
    color: refs.palette.primary,
    fontSize: 18,
    padding: refs.space[1],
  })) as unknown as Part
  const Words = binding.styled(Label as never)() as unknown as Part
  const Inherits = binding.styled(Label as never)({ color: 'inherit' }) as unknown as Part
  return function Card() {
    return (
      <Box>
        <Words>words</Words>
        <Inherits>inherits</Inherits>
      </Box>
    )
  }
}

describe('one source with a text inside a container that names a colour', () => {
  it('leaves the colour to the browser on the web: the text names none and has no style attribute', () => {
    const sheet = createMemorySheet()
    const binding = createWebStyle(theme, {
      prefix: 'u',
      cache: createCache({ prefix: 'u', sheet }),
    })
    const Card = createCard(binding, 'div', 'span')
    render(<Card />)
    const rules = (className: string) =>
      sheet.rules.filter((rule) => rule.includes(`.${className}{`))
    const box = screen.getByText('words').parentElement as HTMLElement
    expect(rules(box.className.split(' ')[0]).join('')).toContain('color:var(--u-palette-primary)')
    const words = screen.getByText('words')
    expect(words.hasAttribute('style')).toBe(false)
    expect(rules(words.className.split(' ')[0]).join('')).not.toContain('color:')
    expect(rules(screen.getByText('inherits').className.split(' ')[0]).join('')).toContain(
      'color:inherit'
    )
  })

  it('gives the text the colour from the scope on React Native, and drops inherit', () => {
    const binding = createNativeStyle(theme)
    const Card = createCard(
      binding as unknown as ReturnType<typeof createWebStyle<typeof theme>>,
      View as never,
      Text as never
    )
    render(<Card />)
    const styleOf = (id: string) =>
      Object.assign(
        {},
        ...(JSON.parse(screen.getByText(id).getAttribute('data-style') as string) as object[])
      )
    expect(styleOf('words')).toEqual({ color: '#0000ff', fontSize: 18 })
    expect(styleOf('inherits')).toEqual({ color: '#0000ff', fontSize: 18 })
  })
})

/** The one source of a design system: its own text component, marked, and one that is not, under a container that names a colour. */
function createMarkedCard(
  binding: ReturnType<typeof createWebStyle<typeof theme>>,
  Container: string | ((props: Record<string, unknown>) => unknown),
  Label: string | ((props: Record<string, unknown>) => unknown)
) {
  const render = (props: Record<string, unknown>) => createElement(Label as never, props)
  const Marked = Object.assign((props: Record<string, unknown>) => render(props), {
    readsTextScope: true,
  })
  const Unmarked = (props: Record<string, unknown>) => render(props)
  const Box = binding.styled(Container as never)({
    color: '#0000ff',
    fontSize: 18,
  }) as never as Part
  const Phone = binding.styled(Marked as never)({ fontWeight: 'bold' }) as never as Part
  const Plain = binding.styled(Unmarked as never)({ fontWeight: 'bold' }) as never as Part
  return function Card() {
    return (
      <Box>
        <Phone>marked</Phone>
        <Plain>unmarked</Plain>
      </Box>
    )
  }
}

describe('one source with a design system text that is marked readsTextScope', () => {
  it('ignores the marker on the web: the text names no colour', () => {
    const sheet = createMemorySheet()
    const binding = createWebStyle(theme, {
      prefix: 'u',
      cache: createCache({ prefix: 'u', sheet }),
    })
    const Card = createMarkedCard(binding, 'div', 'span')
    render(<Card />)
    const css = sheet.rules.join('')
    expect(css).not.toContain('font-weight:bold;color')
    for (const id of ['marked', 'unmarked']) {
      const element = screen.getByText(id)
      expect(element.hasAttribute('style')).toBe(false)
      const own = sheet.rules.filter((rule) =>
        rule.includes(`.${element.className.split(' ')[0]}{`)
      )
      expect(own.join('')).toContain('font-weight:bold')
      expect(own.join('')).not.toContain('color:')
    }
  })

  it('has the marked text read the scope on React Native, and the unmarked one not', () => {
    const binding = createNativeStyle(theme)
    const Card = createMarkedCard(
      binding as unknown as ReturnType<typeof createWebStyle<typeof theme>>,
      View as never,
      Text as never
    )
    render(<Card />)
    const styleOf = (id: string) =>
      Object.assign(
        {},
        ...(JSON.parse(screen.getByText(id).getAttribute('data-style') as string) as object[])
      )
    expect(styleOf('marked')).toEqual({ color: '#0000ff', fontSize: 18, fontWeight: 'bold' })
    expect(styleOf('unmarked')).toEqual({ fontWeight: 'bold' })
  })
})
