import { createCache } from '../cache'
import { add } from '../style/calc'
import {
  attachLiveNames,
  readLiveNames,
  rootLiveNames,
  rootLiveRules,
  rootLiveStyle,
} from './liveClass'
import { createLiveValue, declareLiveValue, readAsAttached, writeLiveValue } from './liveValue'

afterEach(() => {
  document.head.innerHTML = ''
})

const setup = (prefix: string) => {
  const cache = createCache({ prefix, hasLayers: false })
  return { cache, name: (id: number) => `--${prefix}-value-${id}` }
}

describe('the live values that a class reads', () => {
  it('finds a value, the text of a reference, and a value in a nested style, as the cache registered them', () => {
    const { cache, name } = setup('ca')
    const first = createLiveValue(name(1), 1)
    const second = createLiveValue(name(2), 2)
    const third = createLiveValue(name(3), 3)
    const className = readAsAttached(() =>
      cache.css({
        left: first,
        width: add(second, 4),
        margin: null,
        opacity: 1,
        '&:hover': { top: [third] },
      } as never)
    )
    expect(readLiveNames(cache, className)).toEqual([name(1), name(2), name(3)])
  })

  it('finds a class that was made before and written once, and reads a style once', () => {
    const { cache, name } = setup('cb')
    const value = createLiveValue(name(1), 1)
    const style = { left: value }
    const first = readAsAttached(() => cache.css(style as never))
    const again = readAsAttached(() => cache.css(style as never))
    expect(again).toBe(first)
    expect(readLiveNames(cache, `${first} ${again}`)).toEqual([name(1)])
  })

  it('finds no name for a class with none, for an unregistered class, and for no class', () => {
    const { cache } = setup('cc')
    createLiveValue('--cc-value-1', 1)
    const plain = cache.css({ color: 'red', width: 'var(--space-2)' })
    expect(readLiveNames(cache, plain)).toEqual([])
    expect(readLiveNames(cache, 'unknown')).toEqual([])
    expect(readLiveNames(cache, '')).toEqual([])
  })

  it('finds none on a server', () => {
    const { cache, name } = setup('cd')
    const className = readAsAttached(() =>
      cache.css({ left: createLiveValue(name(1), 1) } as never)
    )
    vi.stubGlobal('document', undefined)
    try {
      expect(readLiveNames(cache, className)).toEqual([])
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

describe('attaching an element to the values of names', () => {
  it('attaches it to each declared value, and detaches it from each', () => {
    const { cache, name } = setup('ce')
    const first = createLiveValue(name(1), 1)
    const second = createLiveValue(name(2), 2)
    const firstRule = declareLiveValue(cache, first)
    declareLiveValue(cache, second)
    const element = document.createElement('div')
    const detach = attachLiveNames([name(1), name(2)], element)
    expect(element.style.getPropertyValue(name(1))).toBe('1')
    expect(element.style.getPropertyValue(name(2))).toBe('2')
    firstRule.set(writeLiveValue(first, 5))
    expect(element.style.getPropertyValue(name(1))).toBe('5')
    detach()
    expect(element.style.getPropertyValue(name(1))).toBe('')
    expect(element.style.getPropertyValue(name(2))).toBe('')
  })

  it('records a name that is not declared yet as read where the engine cannot see the element, so its rule is kept in step when it is', () => {
    const { cache, name } = setup('cf')
    const element = document.createElement('div')
    const detach = attachLiveNames([name(1)], element)
    detach()
    const value = createLiveValue(name(1), 1)
    const rule = declareLiveValue(cache, value)
    rule.set(writeLiveValue(value, 4))
    const declared = (
      (document.head.querySelector('style[data-style="cf-values"]') as HTMLStyleElement)
        .sheet as CSSStyleSheet
    ).cssRules[0] as CSSStyleRule
    expect(declared.style.getPropertyValue(name(1))).toBe('4')
  })

  it('roots the names it is given: a declared value at once', () => {
    const { cache, name } = setup('cg')
    const value = createLiveValue(name(1), 1)
    const rule = declareLiveValue(cache, value)
    rootLiveNames([name(1)])
    rule.set(writeLiveValue(value, 6))
    const declared = (
      (document.head.querySelector('style[data-style="cg-values"]') as HTMLStyleElement)
        .sheet as CSSStyleSheet
    ).cssRules[0] as CSSStyleRule
    expect(declared.style.getPropertyValue(name(1))).toBe('6')
  })
})

describe('the values that a cache roots', () => {
  const readRoot = (prefix: string, name: string) => {
    const element = document.head.querySelector(`style[data-style="${prefix}-values"]`)
    const sheet = (element as HTMLStyleElement).sheet as CSSStyleSheet
    return (sheet.cssRules[0] as CSSStyleRule).style.getPropertyValue(name)
  }

  it('roots the values of a style given outside a styled component, and not on a server', () => {
    const { cache, name } = setup('ci')
    const value = createLiveValue(name(1), 1)
    const rule = declareLiveValue(cache, value)
    rule.attach(document.createElement('div'))
    vi.stubGlobal('document', undefined)
    try {
      rootLiveStyle({ left: value })
    } finally {
      vi.unstubAllGlobals()
    }
    rule.set(writeLiveValue(value, 2))
    expect(readRoot('ci', name(1))).toBe('1')
    rootLiveStyle({ left: value })
    expect(readRoot('ci', name(1))).toBe('2')
  })

  it('roots the values that the rules of a global style or of keyframes read, and not on a server', () => {
    const { cache, name } = setup('cj')
    const value = createLiveValue(name(1), 1)
    const rule = declareLiveValue(cache, value)
    rule.attach(document.createElement('div'))
    vi.stubGlobal('document', undefined)
    try {
      rootLiveRules([`:root{left:var(${name(1)}, 1)}`])
    } finally {
      vi.unstubAllGlobals()
    }
    rule.set(writeLiveValue(value, 3))
    expect(readRoot('cj', name(1))).toBe('1')
    rootLiveRules(['a{color:red}', `:root{left:var(${name(1)}, 1)}`])
    expect(readRoot('cj', name(1))).toBe('3')
  })

  it('roots nothing when no value was made', () => {
    expect(() => rootLiveRules([])).not.toThrow()
  })

  it('leaves the registry alone for a handle that another took the place of', () => {
    const { cache, name } = setup('ck')
    const value = createLiveValue(name(1), 1)
    const first = declareLiveValue(cache, value)
    const second = declareLiveValue(cache, value)
    first.remove()
    const element = document.createElement('div')
    attachLiveNames([name(1)], element)()
    expect(element.style.getPropertyValue(name(1))).toBe('')
    const detach = attachLiveNames([name(1)], element)
    expect(element.style.getPropertyValue(name(1))).toBe('1')
    detach()
    second.remove()
  })
})

describe('the values under a selector that reaches outside the element', () => {
  const readRoot = (prefix: string, name: string) => {
    const element = document.head.querySelector(`style[data-style="${prefix}-values"]`)
    const sheet = (element as HTMLStyleElement).sheet as CSSStyleSheet
    return (sheet.cssRules[0] as CSSStyleRule).style.getPropertyValue(name)
  }

  it.each([
    '& + &',
    '& ~ span',
    '& + div',
    ':has(&)',
    '*:has(> &)',
    '& + &, & span',
    ':is(& + div)',
    ':where(& ~ span)',
    ':is(:where(& + p))',
    ':has(+ .a)',
    ':is(:not(.a), & + p)',
  ])('roots a value under %j as well as attaching it', (key) => {
    const { cache, name } = setup('cl')
    const value = createLiveValue(name(1), 1)
    const rule = declareLiveValue(cache, value)
    const className = readAsAttached(() => cache.css({ [key]: { left: value } } as never))
    expect(readLiveNames(cache, className)).toEqual([name(1)])
    rule.set(writeLiveValue(value, 7))
    expect(readRoot('cl', name(1))).toBe('7')
  })

  it.each([
    '@media (min-width: 1px)',
    '@supports (display: grid)',
    '@container (min-width: 1px)',
    '& span',
    '& > *',
    '&:hover',
    '&::before',
    '.parent &',
    '&:nth-child(2n+1)',
    '&[data-a~=b]',
    ':hover',
    '&:not(.a + &)',
    '&:is(:hover, :focus)',
    '&:is(:nth-child(2n+1))',
    '&:is([data-a~="("])',
  ])('leaves a value under %j attached only', (key) => {
    const { cache, name } = setup('cm')
    const value = createLiveValue(name(1), 1)
    const rule = declareLiveValue(cache, value)
    rule.attach(document.createElement('div'))
    const className = readAsAttached(() => cache.css({ [key]: { left: value } } as never))
    expect(readLiveNames(cache, className)).toEqual([name(1)])
    rule.set(writeLiveValue(value, 7))
    expect(readRoot('cm', name(1))).toBe('1')
  })
})

describe('the references written as text under a selector that reaches outside', () => {
  it('roots the value of a calc under a sibling selector, and rooting twice does nothing more', () => {
    const readRoot = (name: string) => {
      const element = document.head.querySelector('style[data-style="cn-values"]')
      const sheet = (element as HTMLStyleElement).sheet as CSSStyleSheet
      return (sheet.cssRules[0] as CSSStyleRule).style.getPropertyValue(name)
    }
    const { cache, name } = setup('cn')
    const value = createLiveValue(name(1), 1)
    const rule = declareLiveValue(cache, value)
    const className = readAsAttached(() =>
      cache.css({ '& ~ span': { left: add(value, 4) } } as never)
    )
    readLiveNames(cache, className)
    rootLiveNames([name(1)])
    rule.set(writeLiveValue(value, 9))
    expect(readRoot(name(1))).toBe('9')
  })
})
