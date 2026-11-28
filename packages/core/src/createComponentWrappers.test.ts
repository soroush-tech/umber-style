import { createComponentWrappers } from './createComponentWrappers'

/** What the stand-in of `createElement` returns: the component and the props it was given. */
type Element = { component: unknown; props: Record<string, unknown> }

function setup() {
  const sheets: unknown[] = []
  const wrappers = createComponentWrappers({
    useTheme: () => ({ tone: 'dark' }),
    useStyle: (sheet: never) => {
      sheets.push(sheet)
      return { card: 'entry' }
    },
    createElement: (component: never, props: object) => ({ component, props }),
  })
  return { ...wrappers, sheets }
}

describe('createComponentWrappers', () => {
  it('renders the component with theme set to what useTheme returns, over a theme it is given', () => {
    const { withTheme } = setup()
    const Card = (_props: object) => null
    const Wrapped = withTheme(Card)
    const element = Wrapped({ id: 'a', theme: 'given', ref: 'r' }) as Element
    expect(element.component).toBe(Card)
    expect(element.props).toEqual({ id: 'a', theme: { tone: 'dark' }, ref: 'r' })
  })

  it('renders the component with styles set to what useStyle returns for the sheet, called in the render', () => {
    const { withStyle, sheets } = setup()
    const sheet = { card: 'card' }
    const Wrapped = withStyle(sheet)((_props: object) => null)
    expect(sheets).toEqual([])
    const element = Wrapped({ styles: 'given' }) as Element
    expect(element.props).toEqual({ styles: { card: 'entry' } })
    expect(sheets).toEqual([sheet])
  })

  it('copies the statics that are not React own, with their descriptors, symbols too', () => {
    const { withTheme } = setup()
    const symbol = Symbol('static')
    class Card {
      static defaultProps = { label: 'default' }
      static contextType = 'context'
      static Item = 'item'
      static readSize() {
        return 2
      }
    }
    Object.defineProperty(Card, symbol, { value: 'symbol', enumerable: false })
    const Wrapped = withTheme(Card) as unknown as Record<PropertyKey, unknown>
    expect(Wrapped.Item).toBe('item')
    expect((Wrapped.readSize as () => number)()).toBe(2)
    expect(Object.getOwnPropertyDescriptor(Wrapped, symbol)).toEqual({
      value: 'symbol',
      enumerable: false,
      writable: false,
      configurable: false,
    })
    expect(Object.hasOwn(Wrapped, 'defaultProps')).toBe(false)
    expect(Object.hasOwn(Wrapped, 'contextType')).toBe(false)
    expect(Wrapped.prototype).not.toBe(Card.prototype)
  })

  it('leaves out the members of an object that memo or forwardRef makes', () => {
    const { withTheme } = setup()
    const render = () => null
    const memo = { $$typeof: Symbol.for('react.memo'), type: render, compare: null, render }
    const Wrapped = withTheme(memo) as unknown as Record<PropertyKey, unknown>
    for (const key of ['$$typeof', 'type', 'compare', 'render']) {
      expect(Object.hasOwn(Wrapped, key)).toBe(false)
    }
  })

  it('names the wrapper after the display name, else the name, else Component', () => {
    const { withStyle, withTheme } = setup()
    const Named = () => null
    Named.displayName = 'Fancy'
    class Card {}
    expect(withTheme(Card).displayName).toBe('withTheme(Card)')
    expect(withStyle({})(Named).displayName).toBe('withStyle(Fancy)')
    expect(withTheme({}).displayName).toBe('withTheme(Component)')
  })
})
