import { act, render, screen } from '@testing-library/react'
import { Children, createElement, type ReactNode } from 'react'
import { Pressable, Text, View } from 'react-native'
import { at, state } from '@umber-style/core'
import { platform } from '../../vitest.react-native'
import { createStyle } from '../style'
import { extendScope, followPress, NO_SCOPE, provideScope, withScope } from './textScope'
import { hasTextKey, toNativeStyle } from './toNativeStyle'

const theme = { palette: { text: '#111111', accent: '#0000ff' } }
const { styled } = createStyle(theme)

type Component = (props: Record<string, unknown>) => ReactNode

/** What the platform makes of the style list of the element with this test id: the keys in order, a later one winning. */
function readStyle(testID: string): Record<string, unknown> {
  const raw = screen.getByTestId(testID).getAttribute('data-style')
  return Object.assign({}, ...(JSON.parse(raw as string) as object[]))
}

/** A stand-in for a native component of the platform that is not `Text`: it records the props it gets. */
function createStandIn() {
  const calls: Record<string, unknown>[] = []
  const Host = (props: Record<string, unknown>) => {
    calls.push(props)
    return createElement('view', null, props.children as ReactNode)
  }
  return { Host, calls }
}

afterEach(() => platform.forgetPressables())

describe('a styled Text reads the text scope of the styled components above it', () => {
  it('shows the colour and font of a styled View, which a Text did not get before', () => {
    const Box = styled(View as never)({
      color: 'red',
      fontFamily: 'Serif',
      fontSize: 18,
      padding: 4,
    }) as never as Component
    const Words = styled(Text as never)() as never as Component
    render(createElement(Box, null, createElement(Words, { testID: 'words' })))
    expect(readStyle('words')).toEqual({ color: 'red', fontFamily: 'Serif', fontSize: 18 })
  })

  it('keeps its own styles and its style prop over the scope', () => {
    const Box = styled(View as never)({ color: 'red', fontSize: 18 }) as never as Component
    const Words = styled(Text as never)({ color: 'green' }) as never as Component
    render(
      createElement(
        Box,
        null,
        createElement(Words, { testID: 'own' }),
        createElement(Words, { testID: 'prop', style: { fontSize: 30 } })
      )
    )
    expect(readStyle('own')).toEqual({ color: 'green', fontSize: 18 })
    expect(readStyle('prop')).toEqual({ color: 'green', fontSize: 30 })
  })

  it('has a nested container override one key and keep the others', () => {
    const Outer = styled(View as never)({
      color: 'red',
      fontSize: 18,
      fontVariant: ['tabular-nums'],
    }) as never as Component
    const Inner = styled(View as never)({ color: 'blue' }) as never as Component
    const Words = styled(Text as never)() as never as Component
    render(
      createElement(
        Outer,
        null,
        createElement(Inner, null, createElement(Words, { testID: 'deep' })),
        createElement(Words, { testID: 'shallow' })
      )
    )
    expect(readStyle('deep')).toEqual({
      color: 'blue',
      fontSize: 18,
      fontVariant: ['tabular-nums'],
    })
    expect(readStyle('shallow')).toEqual({
      color: 'red',
      fontSize: 18,
      fontVariant: ['tabular-nums'],
    })
  })

  it('carries the keys of a function style, of a part, and of the native part', () => {
    const Box = styled(View as never)(
      ({ tone }: { tone?: string }) => ({ color: tone === 'dark' ? 'black' : 'white' }),
      { native: { letterSpacing: 2 } } as never,
      { lineHeight: 20, textAlign: 'center', textTransform: 'uppercase', fontStyle: 'italic' }
    ) as never as Component
    const Words = styled(Text as never)() as never as Component
    render(createElement(Box, { tone: 'dark' }, createElement(Words, { testID: 'words' })))
    expect(readStyle('words')).toEqual({
      color: 'black',
      letterSpacing: 2,
      lineHeight: 20,
      textAlign: 'center',
      textTransform: 'uppercase',
      fontStyle: 'italic',
    })
  })

  it('has a Text inside a Text pass its keys down, and keep the platform inheritance', () => {
    const Outer = styled(Text as never)({ color: 'red', fontWeight: 'bold' }) as never as Component
    const Inner = styled(Text as never)({ fontSize: 12 }) as never as Component
    render(createElement(Outer, { testID: 'outer' }, createElement(Inner, { testID: 'inner' })))
    expect(readStyle('outer')).toEqual({ color: 'red', fontWeight: 'bold' })
    expect(readStyle('inner')).toEqual({ color: 'red', fontWeight: 'bold', fontSize: 12 })
  })

  it('reads it in a Text that has states too', () => {
    const Box = styled(View as never)({ color: 'red' }) as never as Component
    const Words = styled(Text as never)({
      margin: 1,
      ...at(state('disabled'), { opacity: 0.5 }),
    }) as never as Component
    render(createElement(Box, null, createElement(Words, { testID: 'words', disabled: true })))
    expect(readStyle('words')).toEqual({ color: 'red', margin: 1, opacity: 0.5 })
  })

  it('has a Text with no styled container above it render the list it did before', () => {
    const Words = styled(Text as never)({ color: 'green' }) as never as Component
    render(createElement(Words, { testID: 'alone' }))
    expect(JSON.parse(screen.getByTestId('alone').getAttribute('data-style') as string)).toEqual([
      { color: 'green' },
    ])
  })

  it('does not read it in a TextInput, or in any component that is not Text', () => {
    const { Host, calls } = createStandIn()
    const Box = styled(View as never)({ color: 'red' }) as never as Component
    const Field = styled(Host as never)({ padding: 2 }) as never as Component
    render(createElement(Box, null, createElement(Field)))
    expect(calls[0].style).toEqual([{ padding: 2 }])
  })

  it('reads it in a wrapper of Text that is marked readsTextScope, and not in one that is not', () => {
    const wrap = (props: Record<string, unknown>) => createElement(Text, props)
    const Marked = Object.assign((props: Record<string, unknown>) => wrap(props), {
      readsTextScope: true,
    })
    const Unmarked = (props: Record<string, unknown>) => wrap(props)
    const Box = styled(View as never)({ color: 'red', fontSize: 18 }) as never as Component
    const Phone = styled(Marked as never)({ fontWeight: 'bold' }) as never as Component
    const Plain = styled(Unmarked as never)({ fontWeight: 'bold' }) as never as Component
    render(
      createElement(
        Box,
        null,
        createElement(Phone, { testID: 'marked' }),
        createElement(Plain, { testID: 'unmarked' })
      )
    )
    expect(readStyle('marked')).toEqual({ color: 'red', fontSize: 18, fontWeight: 'bold' })
    expect(readStyle('unmarked')).toEqual({ fontWeight: 'bold' })
  })

  it('keeps the marker through a styled component made from a marked one, and provides the scope below it', () => {
    const Marked = Object.assign((props: Record<string, unknown>) => createElement(Text, props), {
      readsTextScope: true,
    })
    const Box = styled(View as never)({ color: 'red' }) as never as Component
    const Phone = styled(Marked as never)({ fontSize: 20 })
    const Wider = styled(Phone as never)({ letterSpacing: 2 }) as never as Component
    const Words = styled(Marked as never)() as never as Component
    render(
      createElement(
        Box,
        null,
        createElement(Wider, { testID: 'wider' }, createElement(Words, { testID: 'inner' }))
      )
    )
    expect(readStyle('wider')).toEqual({ color: 'red', fontSize: 20, letterSpacing: 2 })
    expect(readStyle('inner')).toEqual({ color: 'red', fontSize: 20, letterSpacing: 2 })
  })

  it('reaches a Text through the function children of a Pressable', () => {
    const Button = styled(Pressable as never)({ color: 'red' }) as never as Component
    const Words = styled(Text as never)() as never as Component
    render(
      createElement(Button, {
        testID: 'button',
        children: () => createElement(Words, { testID: 'inside' }),
      })
    )
    expect(readStyle('inside')).toEqual({ color: 'red' })
  })

  it('follows the press: the state of the Pressable decides the scope of its function children', () => {
    const Button = styled(Pressable as never)({
      color: 'red',
      ...at(state('pressed'), { color: 'blue' }),
    }) as never as Component
    const Words = styled(Text as never)() as never as Component
    render(
      createElement(Button, {
        testID: 'button',
        children: () => createElement(Words, { testID: 'inside' }),
      })
    )
    expect(readStyle('inside')).toEqual({ color: 'red' })
    act(() => platform.pressable('button').pressIn())
    expect(readStyle('inside')).toEqual({ color: 'blue' })
    act(() => platform.pressable('button').pressOut())
    expect(readStyle('inside')).toEqual({ color: 'red' })
  })

  it('has a function style prop of a Pressable reach its children', () => {
    const Button = styled(Pressable as never)({
      color: 'red',
      ...at(state('pressed'), { color: 'blue' }),
    }) as never as Component
    const Words = styled(Text as never)() as never as Component
    render(
      createElement(Button, {
        testID: 'button',
        style: ({ pressed }: { pressed: boolean }) => ({ fontSize: pressed ? 30 : 12 }),
        children: () => createElement(Words, { testID: 'inside' }),
      })
    )
    expect(readStyle('inside')).toEqual({ color: 'red', fontSize: 12 })
    act(() => platform.pressable('button').pressIn())
    expect(readStyle('inside')).toEqual({ color: 'blue', fontSize: 30 })
  })

  it('gives a Pressable that does not follow the press the scope of its rest state', () => {
    const Button = styled(Pressable as never)({
      color: 'red',
      ...at(state('hovered'), { color: 'blue' }),
    }) as never as Component
    const Words = styled(Text as never)() as never as Component
    render(
      createElement(Button, {
        testID: 'button',
        children: () => createElement(Words, { testID: 'inside' }),
      })
    )
    expect(readStyle('inside')).toEqual({ color: 'red' })
  })

  it('gives a Pressable with plain children the scope of its rest state: only a function of the press follows it', () => {
    const Button = styled(Pressable as never)({
      color: 'red',
      ...at(state('pressed'), { color: 'blue' }),
    }) as never as Component
    const Words = styled(Text as never)() as never as Component
    render(createElement(Button, { testID: 'button' }, createElement(Words, { testID: 'inside' })))
    act(() => platform.pressable('button').pressIn())
    expect(readStyle('inside')).toEqual({ color: 'red' })
  })

  it('renders a component with no children, or with a function style that names no text key, as before', () => {
    const { Host, calls } = createStandIn()
    const Empty = styled(Host as never)({ color: 'red' }) as never as Component
    const Plain = styled(Host as never)(() => ({ padding: 1 })) as never as Component
    const Words = styled(Text as never)() as never as Component
    render(createElement(Empty))
    expect(calls[0].children).toBeUndefined()
    render(createElement(Plain, null, createElement(Words, { testID: 'plain' })))
    expect(JSON.parse(screen.getByTestId('plain').getAttribute('data-style') as string)).toEqual([])
  })
})

describe('what a component renders when it names no text key', () => {
  it('has the same element tree: its children are not wrapped', () => {
    const { Host, calls } = createStandIn()
    const Box = styled(Host as never)({ padding: 4, margin: 2 }) as never as Component
    const child = createElement('view')
    render(createElement(Box, null, child))
    expect(calls[0].children).toBe(child)
  })

  it('hands on the children of one that names a text key, or has a function style, as they were given', () => {
    const { Host, calls } = createStandIn()
    const Colored = styled(Host as never)({ color: 'red' }) as never as Component
    const Computed = styled(Host as never)(() => ({ padding: 1 })) as never as Component
    const child = createElement('view')
    render(createElement(Colored, null, child))
    render(createElement(Computed, null, child))
    expect(calls[0].children).toBe(child)
    expect(calls[1].children).toBe(child)
  })

  it('does not read the context of a component that is not a provider', () => {
    const { Host, calls } = createStandIn()
    const Box = styled(Host as never)({ padding: 4 }) as never as Component
    render(createElement(Box))
    expect(calls[0].style).toEqual([{ padding: 4 }])
  })
})

describe('what a reader does when the scope does not change', () => {
  it('does not render again while the values stay the same, and does when one changes', () => {
    let renders = 0
    const Box = styled(View as never)(({ tone, size }: { tone: number; size: number }) => ({
      color: 'red',
      fontSize: size,
      opacity: tone,
    })) as never as Component
    const Words = styled(Text as never)(() => {
      renders++
      return {}
    }) as never as Component
    const words = createElement(Words, { testID: 'words' })
    const { rerender } = render(createElement(Box, { tone: 1, size: 10 }, words))
    expect(renders).toBe(1)
    rerender(createElement(Box, { tone: 0.5, size: 10 }, words))
    expect(renders).toBe(1)
    rerender(createElement(Box, { tone: 0.5, size: 12 }, words))
    expect(renders).toBe(2)
    expect(readStyle('words')).toEqual({ color: 'red', fontSize: 12 })
  })
})

describe("'inherit' under a text key", () => {
  it('is dropped, so that the scope shows', () => {
    expect(toNativeStyle({ color: 'inherit', fontSize: 12, fontFamily: 'inherit' })).toEqual({
      fontSize: 12,
    })
    const Box = styled(View as never)({ color: 'red' }) as never as Component
    const Words = styled(Text as never)({ color: 'inherit' }) as never as Component
    render(createElement(Box, null, createElement(Words, { testID: 'words' })))
    expect(readStyle('words')).toEqual({ color: 'red' })
  })

  it('is not carried by a scope', () => {
    const Box = styled(View as never)(() => ({ color: 'red' }), {
      color: 'inherit',
    }) as never as Component
    const Words = styled(Text as never)() as never as Component
    render(createElement(Box, null, createElement(Words, { testID: 'words' })))
    expect(readStyle('words')).toEqual({ color: 'red' })
  })
})

describe('hasTextKey', () => {
  it('finds a text key at the top, in the native part and in a part, and not in the web part', () => {
    expect(hasTextKey({ padding: 1, fontSize: 12 })).toBe(true)
    expect(hasTextKey({ native: { color: 'red' } })).toBe(true)
    expect(hasTextKey({ ...at(state('pressed'), { color: 'red' }) })).toBe(true)
    expect(hasTextKey({ web: { color: 'red' }, padding: 1 })).toBe(false)
    expect(hasTextKey({ shadowOffset: { color: 'red' } })).toBe(false)
    expect(hasTextKey({ ...at(state('pressed'), { opacity: 0.5 }) })).toBe(false)
  })
})

describe('extendScope', () => {
  it('gives the parent back when no entry names a text key a scope carries', () => {
    expect(extendScope(NO_SCOPE, [])).toBe(NO_SCOPE)
    expect(extendScope(NO_SCOPE, [{ padding: 1 }, { color: 'inherit' }, { color: {} }, 7])).toBe(
      NO_SCOPE
    )
  })

  it('gives the same object for the same values, and one with the last value of each key', () => {
    const first = extendScope(NO_SCOPE, [{ color: 'red' }, { color: 'blue', fontSize: 4 }])
    expect(first).toEqual({ color: 'blue', fontSize: 4 })
    expect(extendScope(NO_SCOPE, [{ fontSize: 4, color: 'blue' }])).toBe(first)
    expect(extendScope(first, [{ color: 'green' }])).toEqual({ color: 'green', fontSize: 4 })
  })

  it('keeps a bounded number of scopes for one parent', () => {
    const parent = extendScope(NO_SCOPE, [{ color: 'red' }])
    const scopes = Array.from({ length: 80 }, (_, size) =>
      extendScope(parent, [{ fontSize: size }])
    )
    expect(scopes[79]).toEqual({ color: 'red', fontSize: 79 })
    expect(extendScope(parent, [{ fontSize: 79 }])).toBe(scopes[79])
  })

  it('is read first by withScope, which leaves an empty scope out', () => {
    expect(withScope(NO_SCOPE, [{ a: 1 }])).toEqual([{ a: 1 }])
    expect(withScope({ color: 'red' }, [{ a: 1 }])).toEqual([{ color: 'red' }, { a: 1 }])
  })

  it('provides around an element, and around the result of a function of the press', () => {
    const scope = { color: 'red' }
    const element = createElement('view')
    const plain = provideScope(element, scope)
    expect(plain.props).toEqual({ value: scope, children: element })
    const wrapped = followPress(
      (state: { pressed: boolean }) => String(state.pressed),
      (pressed) => ({ color: pressed ? 'blue' : 'red' })
    ) as (state: { pressed: boolean }) => { props: { value: unknown; children: unknown } }
    expect(wrapped({ pressed: true }).props).toEqual({ value: { color: 'blue' }, children: 'true' })
  })
})

describe('what a composite component below a provider is given', () => {
  const Counter = ({ children }: { children?: ReactNode }) =>
    createElement(View, null, String(Children.count(children)))
  const two = [createElement(View, { key: 'a' }), createElement(View, { key: 'b' })]

  it('counts two children through a fixed style, a function style and a text key', () => {
    const Fixed = styled(Counter as never)({ padding: 1 }) as never as Component
    const FromProps = styled(Counter as never)(({ tone }: { tone?: number }) => ({
      opacity: tone,
    })) as never as Component
    const WithText = styled(Counter as never)({ color: 'red' }) as never as Component
    for (const Box of [Fixed, FromProps, WithText]) {
      const { container, unmount } = render(createElement(Box, { tone: 1 }, ...two))
      expect(container.textContent).toBe('2')
      unmount()
    }
  })

  it('gives the same elements to Children.toArray, and keeps string children a string', () => {
    const seen: unknown[] = []
    const Spy = ({ children }: { children?: ReactNode }) => {
      seen.push(children)
      return createElement(View)
    }
    const Box = styled(Spy as never)({ color: 'red' }) as never as Component
    render(createElement(Box, null, ...two))
    expect(
      Children.toArray(seen[0] as ReactNode).map((child) => (child as { key: string }).key)
    ).toEqual(['.$a', '.$b'])
    render(createElement(Box, null, 'hello'))
    expect(typeof seen[1]).toBe('string')
  })

  it('still reaches a styled Text below a composite', () => {
    const Words = styled(Text as never)() as never as Component
    const Wrap = ({ children }: { children?: ReactNode }) => createElement(View, null, children)
    const Outer = styled(Wrap as never)({ color: 'blue' }) as never as Component
    render(createElement(Outer, null, createElement(Words, { testID: 'deep' })))
    expect(readStyle('deep')).toEqual({ color: 'blue' })
  })

  it('does not give a reader its own provided value: its own styles come first', () => {
    const Own = styled(Text as never)({ color: 'green' }) as never as Component
    const Box = styled(View as never)({ color: 'red', fontSize: 18 }) as never as Component
    render(createElement(Box, null, createElement(Own, { testID: 'own' }, 'x')))
    expect(readStyle('own')).toEqual({ color: 'green', fontSize: 18 })
    const Alone = styled(Text as never)({ fontSize: 9 }) as never as Component
    render(createElement(Alone, { testID: 'alone' }, 'x'))
    expect(readStyle('alone')).toEqual({ fontSize: 9 })
  })
})
