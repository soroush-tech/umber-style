// The types of `as` in shared code: the props of the component it names are accepted, and every call that
// gives the props of the tag types as before. Compiled by every program of `pnpm typecheck` (the three
// export conditions, loose and strict); the run is on the web and checks that the components work.
import { render } from '@testing-library/react'
import {
  createElement,
  forwardRef,
  memo,
  type ComponentProps,
  type ElementType,
  type ReactNode,
  type Ref,
  type RefObject,
} from 'react'
import { Pressable, Text, View } from 'react-native'
import { expectTypeOf } from 'vitest'
import {
  createStyle,
  type SharedPublicComponent,
  type SharedStyleProp,
} from '@umber-style/react-hybrid'

const { styled } = createStyle({ space: [0, 4, 8] })

/** What a `ref` of `Route` holds. */
interface Navigator {
  go(): void
}

interface RouteProps {
  to: string
  className?: string
  ref?: Ref<Navigator>
  onGo?: (navigator: Navigator) => void
}

/** A stand-in for a component of the app: it gives its `ref` and `onGo` what they are typed with. */
function Route({ to, className, ref, onGo }: RouteProps) {
  const navigator: Navigator = { go: () => undefined }
  if (typeof ref === 'object' && ref !== null) ref.current = navigator
  onGo?.(navigator)
  return createElement('a', { className, href: to }, to)
}

// On the web `as` of a host is its prop: the filter has it replaced there, as React Native does without one.
const replaced = { shouldForwardProp: (prop: string) => prop !== 'as' }

const Box = styled(View, replaced)({ margin: 1 })
const Button = styled(Pressable, replaced)<{ variant?: string }>({ padding: 8 })
const Panel = styled(View)<{ variant?: string }>({ padding: 8 })
const Wrapped = styled(Box)({ margin: 2 })
const Public: SharedPublicComponent<typeof Pressable, { variant?: string }> = Button

describe('the types of as in shared code', () => {
  it('take the props of a component, with the own props of the styled component', () => {
    const { container } = render(
      <>
        <Box as={Route} to="/box" />
        <Button as={Route} to="/button" variant="quiet" />
        <Wrapped as={Route} to="/wrapped" />
        <Public as={Route} to="/public" variant="quiet" />
      </>
    )
    expect([...container.children].map((child) => child.getAttribute('href'))).toEqual([
      '/box',
      '/button',
      '/wrapped',
      '/public',
    ])
  })

  it('type a handler and a ref by what as names', () => {
    const navigator: RefObject<Navigator | null> = { current: null }
    const count: RefObject<number | null> = { current: null }
    render(
      <Box
        as={Route}
        to="/ref"
        ref={navigator}
        onGo={(given) => expectTypeOf(given).toEqualTypeOf<Navigator>()}
      />
    )
    // @ts-expect-error: the ref of something else
    const wrong = <Box as={Route} to="/ref" ref={count} />
    expect(navigator.current?.go).toBeTypeOf('function')
    expect(wrong.type).toBe(Box)
  })

  it('take one host in place of another, as a design system does, with a shared style', () => {
    const style: SharedStyleProp = { margin: 4 }
    const elements = [
      <Button key="view" as={View} variant="quiet" style={style} />,
      <Panel
        key="pressable"
        as={Pressable}
        variant="quiet"
        pressed
        onPress={(event) => expectTypeOf(event.nativeEvent.pageX).toEqualTypeOf<number>()}
      />,
      <Box key="text" as={Text} numberOfLines={1} style={style} />,
    ]
    expect(elements).toHaveLength(3)
  })

  it('refuse a prop of neither and a wrong type', () => {
    const wrong = [
      // @ts-expect-error: neither the styled component nor Route takes it
      <Box key="neither" as={Route} to="/" nothing="1" />,
      // @ts-expect-error: the prop of the component given keeps its type
      <Box key="to" as={Route} to={1} />,
      // @ts-expect-error: the own prop keeps its type
      <Button key="variant" as={View} variant={1} />,
      // @ts-expect-error: a View takes no `to`
      <Box key="to-of-view" to="/" />,
      // @ts-expect-error: the public type takes no state props
      <Public key="state" as={View} pressed />,
    ]
    expect(wrong).toHaveLength(5)
  })

  it('keep the props of the tag, its handlers typed by it, also with a prop of as', () => {
    const elements = [
      <Button key="kept" as={View} delayLongPress={1} />,
      <Button
        key="handler"
        as={View}
        onPress={(event) => expectTypeOf(event.nativeEvent.pageX).toEqualTypeOf<number>()}
      />,
      <Button key="mixed" as={Route} to="/" delayLongPress={1} />,
      <Button key="children" as={View}>
        {({ pressed }) => <Text>{String(pressed)}</Text>}
      </Button>,
    ]
    expect(elements).toHaveLength(4)
  })

  it('keep a call without as, a tag name, and an as of ElementType: held, passed on or generic', () => {
    const Given = ({ as }: { as?: ElementType }) => <Button as={as} variant="quiet" />
    const Forward = <C extends ElementType>({ as }: { as: C }) => <Box as={as} />
    const held: ElementType = Route
    const elements = [
      <Box key="tag" as="section" />,
      <Box key="held" as={held} />,
      <Given key="given" />,
      <Forward key="forward" as={View} />,
    ]
    expect(elements).toHaveLength(4)
    expectTypeOf<ComponentProps<typeof Box>['as']>().toEqualTypeOf<ElementType | undefined>()
    expectTypeOf<ComponentProps<typeof Box>['testID']>().toEqualTypeOf<string | undefined>()
  })

  it('keep the handlers of the tag for a component whose props are any', () => {
    const Anything: Exclude<ElementType, string> = () => null
    const element = (
      <Button
        as={Anything}
        onPress={(event) => expectTypeOf(event.nativeEvent.pageX).toEqualTypeOf<number>()}
      />
    )
    expect(element.type).toBe(Button)
  })

  it('take a wrapper of a styled component as its type, as before as was typed', () => {
    const Wrapper = (props: ComponentProps<typeof Button>) => <Button {...props} />
    const More = (props: ComponentProps<typeof Button> & { extra?: number }) => (
      <Button {...props} />
    )
    const given: (typeof Button)[] = [
      Wrapper,
      More,
      memo(Wrapper),
      forwardRef((props: ComponentProps<typeof Button>, _ref) => <Button {...props} />),
      styled(Wrapper)({}),
    ]
    const Required = (_props: { label: string; as?: ElementType }) => null
    const Labelled = styled(Required)({})
    const required: typeof Labelled = (props: ComponentProps<typeof Labelled>) => (
      <Labelled {...props} />
    )
    // @ts-expect-error: a prop that the component it was made from requires is required with as too
    const missing = <Labelled as={View} />
    expect([...given, required, missing]).toHaveLength(7)
  })

  it('take a wrapper of a component as its public type', () => {
    const Wrapper = (props: ComponentProps<typeof Public>) => <Public {...props} />
    const given: (typeof Public)[] = [
      Wrapper,
      memo(Wrapper),
      forwardRef((props: ComponentProps<typeof Public>, _ref) => <Public {...props} />),
      styled(Wrapper)({}),
    ]
    expect(given).toHaveLength(4)
  })

  it('keep the literal of a generic call beside an as that is absent, optional or a union', () => {
    const Base = (_props: {
      as?: ElementType
      'aria-haspopup'?: 'menu' | 'dialog'
      children?: ReactNode
    }) => null
    const Other = (_props: { 'aria-haspopup'?: boolean; children?: ReactNode }) => null
    const Menu = styled(Base)<{ tone?: 'a' | 'b'; onPick?: (tone: 'a' | 'b') => void }>({})
    const pick = <T,>(choices: { web: T; native: T }): T => choices.web
    const Given = ({ as, union }: { as?: ElementType; union: typeof View | typeof Text }) => (
      <>
        <Menu aria-haspopup={pick({ web: 'menu', native: 'dialog' })} />
        <Menu as={as} aria-haspopup={pick({ web: 'menu', native: 'dialog' })} />
        <Menu as={union} aria-haspopup={pick({ web: 'menu', native: 'dialog' })} />
        <Menu as={Other} aria-haspopup={pick({ web: 'menu', native: 'dialog' })} />
        <Menu as={as} tone={pick({ web: 'a', native: 'b' })} />
        <Menu as={as} style={{ position: pick({ web: 'absolute', native: 'relative' }) }} />
        <Menu as={as} onPick={(tone) => pick({ web: tone, native: 'a' })} />
      </>
    )
    expect(<Given union={View} />).toBeDefined()
  })

  it('leave an as that the component declares as it was', () => {
    const Own = (_props: { as?: 'title' | 'body' }) => null
    const Styled = styled(Own)()
    const elements = [<Styled key="a" as="title" />, <Styled key="b" as={Route} />]
    expect(elements).toHaveLength(2)
  })
})
