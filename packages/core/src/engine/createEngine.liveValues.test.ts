import { createCache } from '../cache'
import { globalStyles } from '../sheet'
import { createLiveValue, declareLiveValue, writeLiveValue } from '../theme'
import { createEngine } from './createEngine'

afterEach(() => {
  document.head.innerHTML = ''
})

/** The declaration of the variable `name` in the rule that its value has on `:root`. */
const readRoot = (prefix: string, name: string) => {
  const element = document.head.querySelector(`style[data-style="${prefix}-values"]`)
  const sheet = (element as HTMLStyleElement).sheet as CSSStyleSheet
  return (sheet.cssRules[0] as CSSStyleRule).style.getPropertyValue(name)
}

function setup(prefix: string) {
  const cache = createCache({ hasLayers: false, prefix })
  const engine = createEngine({}, { prefix, cache })
  const value = createLiveValue(`--${prefix}-value-1`, 1)
  const rule = declareLiveValue(cache, value)
  return { cache, engine, value, rule, name: `--${prefix}-value-1` }
}

describe('a live value in the styles of a styler', () => {
  it('is read by the styler as a value that its element attaches to: the rule on :root stays as it was', () => {
    const { engine, value, rule, name } = setup('sa')
    rule.attach(document.createElement('div'))
    const styler = engine.createStyler({}, [{ left: value }])
    const className = styler.getClassName({}, undefined)
    expect(className).not.toBe('')
    rule.set(writeLiveValue(value, 4))
    expect(readRoot('sa', name)).toBe('1')
  })

  it('is read so by the held class of a style prop, and by a function of props', () => {
    const { engine, value, rule, name } = setup('sb')
    rule.attach(document.createElement('div'))
    const styler = engine.createStyler({}, [
      (props: { size: number }) => ({ left: value, top: props.size }),
    ])
    styler.getClassName({ size: 1 }, [{ width: value }])
    styler.getHeldClass({ size: 2 }, [{ height: value }])
    rule.set(writeLiveValue(value, 4))
    expect(readRoot('sb', name)).toBe('1')
  })

  it('is read as a value that the engine cannot see the element of when css() writes it', () => {
    const { cache, value, rule, name } = setup('sc')
    cache.css({ left: value })
    rule.set(writeLiveValue(value, 4))
    expect(readRoot('sc', name)).toBe('4')
  })
})

describe('a live value in what is not a styled component', () => {
  it('is read by a sheet entry that is used on its own, and not by one only given to a styled component', () => {
    const { cache, engine, value, rule, name } = setup('sd')
    rule.attach(document.createElement('div'))
    const entry = cache.createEntry({ left: value })
    engine.createStyler({}, []).getClassName({}, [entry])
    rule.set(writeLiveValue(value, 4))
    expect(readRoot('sd', name)).toBe('1')
    expect(entry.className).not.toBe('')
    rule.set(writeLiveValue(value, 5))
    expect(readRoot('sd', name)).toBe('5')
  })

  it('is read by a global style', () => {
    const { engine, value, rule, name } = setup('se')
    engine.insertGlobal(globalStyles({ body: { left: value } } as never))
    rule.set(writeLiveValue(value, 6))
    expect(readRoot('se', name)).toBe('6')
  })
})
