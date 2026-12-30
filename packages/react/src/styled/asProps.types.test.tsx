// The types of `as`: the props of what it names are accepted. Compiled by the loose and by the strict
// program (tsconfig.json, tsconfig.strict.json); the examples are those of docs/writing-styles.md.
import { render, screen } from '@testing-library/react'
import type { ComponentProps, ElementType, RefObject } from 'react'
import { expectTypeOf } from 'vitest'
import { createStyle } from '../style/createStyle'

const { styled } = createStyle({ space: [0, 4, 8] }, { prefix: 'as' })

const Button = styled('button')({ padding: 8 })
const Toned = styled('button')<{ tone?: 'quiet' | 'loud' }>({ padding: 8 })
const Wrapped = styled(Button)({ margin: 4 })
const Route = ({ to, className }: { to: string; className?: string }) => (
  <a className={className} href={to}>
    {to}
  </a>
)
// A base component with a handler of its own, which no tag has, and a narrow prop.
const Pressable = (_: {
  as?: ElementType
  onPress?: (times: number) => void
  haspopup?: 'menu' | 'dialog'
}) => null
const Press = styled(Pressable)({})
const Identified = styled((_: { id: string }) => null)({})
/** A literal of a generic call: it is widened to `string` unless the call's type is known. */
const pick = <T,>(choices: { web: T; native: T }): T => choices.web

describe('the types of as', () => {
  it('take the props of a tag, with the own props of the component', () => {
    render(
      <>
        <Button as="a" href="/docs">
          Docs
        </Button>
        <Toned as="a" href="/api" tone="quiet">
          API
        </Toned>
        <Wrapped as="a" href="/guide">
          Guide
        </Wrapped>
      </>
    )
    expect(screen.getByRole('link', { name: 'Docs' }).getAttribute('href')).toBe('/docs')
    expect(screen.getByRole('link', { name: 'API' }).getAttribute('href')).toBe('/api')
    expect(screen.getByRole('link', { name: 'Guide' }).getAttribute('href')).toBe('/guide')
  })

  it('take the props of a component', () => {
    render(<Button as={Route} to="/route" />)
    expect(screen.getByRole('link', { name: '/route' })).toBeTruthy()
  })

  it('type a handler and a ref by what as names', () => {
    const anchor: RefObject<HTMLAnchorElement | null> = { current: null }
    const input: RefObject<HTMLInputElement | null> = { current: null }
    const link = (
      <Button
        as="a"
        ref={anchor}
        onClick={(event) => expectTypeOf(event.currentTarget).toExtend<HTMLAnchorElement>()}
      />
    )
    // @ts-expect-error: the ref of another element
    const wrongRef = <Button as="a" ref={input} />
    render(link)
    expect(anchor.current?.tagName).toBe('A')
    expect(wrongRef.type).toBe(Button)
  })

  it('type a handler that the component in as does not declare by the original', () => {
    const elements = [
      <Button
        key="component"
        as={Route}
        to="/docs"
        onClick={(event) => expectTypeOf(event.currentTarget).toExtend<HTMLButtonElement>()}
      >
        Docs
      </Button>,
      <Button key="both" as="a" href="/docs" formAction="/save" />,
      <Press key="tag" as="svg" onPress={(times) => expectTypeOf(times).toEqualTypeOf<number>()} />,
      <Press
        key="own"
        as={Route}
        to="/docs"
        onPress={(times) => expectTypeOf(times).toEqualTypeOf<number>()}
      />,
    ]
    expect(elements).toHaveLength(4)
  })

  it('keep a literal of a generic call, whatever as is', () => {
    const as = undefined as ElementType | undefined
    const elements = [
      <Button key="none" type={pick({ web: 'submit', native: undefined })} />,
      <Button key="optional" as={as} type={pick({ web: 'submit', native: undefined })} />,
      <Button key="tag" as="button" type={pick({ web: 'submit', native: undefined })} />,
      <Press key="other" as="a" haspopup={pick({ web: 'menu', native: undefined })} />,
      <Press key="component" as={Pressable} haspopup={pick({ web: 'menu', native: undefined })} />,
    ]
    expect(elements).toHaveLength(5)
  })

  it('ask for no required prop of the original with as', () => {
    const tag = 'a' as ElementType
    const elements = [
      <Identified key="component" as={Route} to="/docs" />,
      <Identified key="either" as={tag} />,
    ]
    expect(elements).toHaveLength(2)
  })

  it('refuse a prop of neither, and leave a component without as as it was', () => {
    const wrong = [
      // @ts-expect-error: neither an anchor nor the component takes it
      <Button key="neither" as="a" nothing="1" />,
      // @ts-expect-error: a button takes no href
      <Button key="href" href="/docs" />,
      // @ts-expect-error: the component's own prop keeps its type
      <Toned key="tone" as="a" tone="bright" />,
    ]
    expect(wrong).toHaveLength(3)
    expectTypeOf<ComponentProps<typeof Button>['as']>().toEqualTypeOf<ElementType | undefined>()
    expectTypeOf<ComponentProps<typeof Button>['type']>().toEqualTypeOf<
      'button' | 'reset' | 'submit' | undefined
    >()
  })

  it('keep the props of the tag for an as that names no one element', () => {
    const tag = 'a' as ElementType
    render(
      <Button as={tag} type="button">
        either
      </Button>
    )
    expect(screen.getByText('either').tagName).toBe('A')
  })
})
