// The type tests of `when()`, `whenScheme()` and `state()` in a style written for web and mobile:
// `pnpm typecheck` compiles this file with and without the `react-native` export condition.
import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { expectTypeOf } from 'vitest'
import { at, createStyle, state, StyleSheet, styled } from '@umber-style/react-hybrid'

interface HostProps {
  id?: string
  children?: ReactNode
}
const Host = ({ id, children }: HostProps) => <i id={id}>{children}</i>

describe('what the condition keys accept in a style written for web and mobile', () => {
  it('accepts when() and whenScheme() at the top level and inside the parts', () => {
    const { when, whenScheme } = createStyle({ palette: { primary: '#0000ff' } })
    const dark = { palette: { primary: '#8888ff' } }
    const Box = styled(Host)({
      padding: 8,
      [when(dark)]: { padding: 4 },
      [whenScheme('dark')]: { opacity: 0.5 },
      web: { ...at(when(dark), { '&:hover': { opacity: 0.8 } }) },
      native: { [whenScheme('light')]: { elevation: 2 } },
    })
    render(<Box id="conditions" />)
    expectTypeOf(when(dark)).toEqualTypeOf<`@theme ${string}`>()
    expectTypeOf(whenScheme('dark')).toEqualTypeOf<'@scheme dark'>()
    expectTypeOf(whenScheme('light')).toEqualTypeOf<'@scheme light'>()
  })

  it('checks the body of a scheme block as a shared style, and takes state blocks in it', () => {
    const { whenScheme } = createStyle({ palette: { primary: '#0000ff' } })
    const Good = styled(Host)({
      [whenScheme('dark')]: { opacity: 0.5, ...at(state('pressed'), { opacity: 0.3 }) },
      ...at(whenScheme('light'), { opacity: 0.9 }),
    })
    // @ts-expect-error a web-only key in a scheme block at the top
    const Bad = styled(Host)({ [whenScheme('dark')]: { display: 'grid' } })
    // @ts-expect-error a web-only key in a scheme block through at
    const BadAt = styled(Host)({ ...at(whenScheme('dark'), { display: 'grid' }) })
    // @ts-expect-error a web part inside a scheme block
    const BadPart = styled(Host)({ [whenScheme('dark')]: { web: { opacity: 0.5 } } })
    expectTypeOf([Good, Bad, BadAt, BadPart]).toBeArray()
  })

  it('checks a bad block next to when() and whenScheme()', () => {
    const { when, whenScheme } = createStyle({ palette: { primary: '#0000ff' } })
    const dark = { palette: { primary: '#8888ff' } }
    const Bad = styled(Host)({
      padding: 8,
      [when(dark)]: { padding: 4 },
      // @ts-expect-error a web-only key in a scheme block next to when()
      [whenScheme('dark')]: { display: 'grid' },
    })
    // @ts-expect-error a web-only key in a state block next to when() and whenScheme()
    const BadState = styled(Host)({
      padding: 8,
      [when(dark)]: { padding: 4 },
      [whenScheme('dark')]: { opacity: 0.5 },
      ...at(state('pressed'), { display: 'grid' }),
    })
    expectTypeOf([Bad, BadState]).toBeArray()
  })

  it('still rejects a misspelt ordinary key next to a condition', () => {
    const { when } = createStyle({ palette: { primary: '#0000ff' } })
    const Box = styled(Host)({
      // @ts-expect-error a misspelt property
      paddng: 8,
      [when({})]: { padding: 4 },
    })
    expectTypeOf(Box).toBeFunction()
  })
})

describe('what the state keys accept in a style written for web and mobile', () => {
  it('accepts state() through at, alone or next to other keys, in a part and in a function style', () => {
    const Button = styled(Host)({ ...at(state('pressed'), { opacity: 0.7 }) })
    const Card = styled(Host)(
      {
        opacity: 1,
        ...at(state('disabled'), { opacity: 0.4 }),
        [state('hovered')]: { opacity: 0.9 },
      },
      () => ({ web: { ...at(state('focused'), { outlineWidth: 2 }) } })
    )
    render(
      <>
        <Button id="pressed" pressed />
        <Card id="states" hovered focused />
      </>
    )
    expectTypeOf(state('pressed')).toEqualTypeOf<'@state pressed'>()
  })

  it('checks the body of a state block as a shared style, and takes web-only keys inside web', () => {
    const Block = styled(Host)({
      ...at(state('pressed'), { opacity: 0.7, ...at(state('hovered'), { opacity: 0.5 }) }),
      web: { ...at(state('focused'), { outlineWidth: 2, display: 'grid' }) },
    })
    const Good = styled(Host)({
      [state('hovered')]: { opacity: 0.5 },
      web: { [state('focused')]: { display: 'grid' } },
    })
    // @ts-expect-error a web-only value in a state block at the top
    const Bad = styled(Host)({ ...at(state('pressed'), { display: 'grid' }) })
    // @ts-expect-error a web-only key in a state block at the top
    const BadGrid = styled(Host)({ ...at(state('pressed'), { gridTemplateColumns: '1fr 1fr' }) })
    // @ts-expect-error a web part inside a state block
    const BadPart = styled(Host)({ ...at(state('pressed'), { web: { opacity: 0.5 } }) })
    // @ts-expect-error a web-only key in a state block inside a state block
    const BadNested = styled(Host)({
      ...at(state('pressed'), { ...at(state('hovered'), { display: 'grid' }) }),
    })
    // @ts-expect-error the computed form is checked like at()
    const BadComputed = styled(Host)({ [state('hovered')]: { display: 'grid' } })
    expectTypeOf([Block, Good, Bad, BadGrid, BadPart, BadNested, BadComputed]).toBeArray()
  })

  it('checks the blocks of a function style and of a sheet', () => {
    // @ts-expect-error a web-only key in a state block of a function style
    const Box = styled(Host)(() => ({ ...at(state('pressed'), { display: 'grid' }) }))
    // @ts-expect-error a web-only key in a state block of a sheet
    const bad = StyleSheet.create({ bad: { ...at(state('pressed'), { display: 'grid' }) } })
    const good = StyleSheet.create({ good: { ...at(state('pressed'), { opacity: 0.5 }) } })
    expectTypeOf([Box, bad, good]).toBeArray()
  })

  it('rejects a name that is not a state', () => {
    // @ts-expect-error not one of the four states
    expectTypeOf(state('active')).toBeString()
  })
})
