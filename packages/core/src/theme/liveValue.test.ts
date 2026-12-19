import { createCache, createDomSheet, createMemorySheet } from '../cache'
import { add, divide, multiply, negate, subtract } from '../style/calc'
import {
  createLiveText,
  createLiveValue,
  declareLiveValue,
  isLivePercent,
  isLiveValue,
  readAsAttached,
  readLiveName,
  readLiveReference,
  readLiveText,
  writeLiveValue,
} from './liveValue'
import { isAttachedRead, rootLiveName } from './liveRules'

afterEach(() => {
  document.head.innerHTML = ''
  document.body.innerHTML = ''
})

/** The rules of the style element of the values of `prefix`, as the browser writes them. */
const readValueRules = (prefix: string, page: Document = document) => [
  ...((page.head.querySelector(`style[data-style="${prefix}-values"]`) as HTMLStyleElement | null)
    ?.sheet?.cssRules ?? []),
]

describe('a live value', () => {
  it('holds its data only, and gets its get and toString from one prototype that every value shares', () => {
    const first = createLiveValue('--a-value-1', 0)
    const second = createLiveValue('--a-value-2', 4, 'px')
    expect(first.get).toBe(second.get)
    expect(first.toString).toBe(second.toString)
    expect(Object.keys(first)).toEqual([
      'name',
      'reference',
      'unit',
      'isText',
      'current',
      'isRooted',
    ])
    expect(Object.values(first).some((member) => typeof member === 'function')).toBe(false)
    expect([first.get(), second.get()]).toEqual([0, 4])
  })

  it('is made from a percentage as text: the unit is read from it, get() gives text, and a set takes text or a number', () => {
    const left = createLiveValue('--a-value-1', '10%')
    expect(String(left)).toBe('var(--a-value-1, 10%)')
    expect(left.get()).toBe('10%')
    expect(readLiveText(left)).toBe('10%')
    expect(writeLiveValue(left, '40%')).toBe('40%')
    expect(left.get()).toBe('40%')
    // A number keeps the unit.
    expect(writeLiveValue(left, 7.5)).toBe('7.5%')
    expect(left.get()).toBe('7.5%')
    expect(createLiveValue('--a-value-2', '-.5%').get()).toBe('-0.5%')
  })

  it('throws for a percentage that is not one, text set where the value is a number, a unit that is not the percentage, and a unit given with text', () => {
    expect(() => createLiveValue('--a', '10px' as '10%')).toThrow(
      new TypeError(
        'useStyleValue(): a percentage must be a number and %, such as "40%", got 10px.'
      )
    )
    expect(() => createLiveValue('--a', '%' as '10%')).toThrow(TypeError)
    expect(() => writeLiveValue(createLiveValue('--a', '10%'), '40px' as '40%')).toThrow(TypeError)
    expect(() => writeLiveValue(createLiveValue('--a', '10%'), '40' as '40%')).toThrow(TypeError)
    expect(() => writeLiveValue(createLiveValue('--a', 10, '%'), '40%')).toThrow(TypeError)
    expect(() => createLiveValue('--a', '10%', 'px')).toThrow(
      new TypeError(
        'useStyleValue(): "10%" has its unit already; give the unit "px" with a number, or leave it out.'
      )
    )
  })

  it('is the reference to its variable in text, with the first value as its fallback', () => {
    const left = createLiveValue('--a-value-1', 12, '%')
    expect(String(left)).toBe('var(--a-value-1, 12%)')
    expect(`${left}`).toBe('var(--a-value-1, 12%)')
    expect(readLiveName(left)).toBe('--a-value-1')
    expect(readLiveReference(left)).toBe('var(--a-value-1, 12%)')
    expect(readLiveText(left)).toBe('12%')
    expect(writeLiveValue(left, 40)).toBe('40%')
    // The reference stays: the class that uses it is the same whatever the value holds.
    expect(String(left)).toBe('var(--a-value-1, 12%)')
    expect(left.get()).toBe(40)
  })

  it('is told apart from other values, also those of another copy of the core', () => {
    expect(isLiveValue(createLiveValue('--a-value-1', 0))).toBe(true)
    expect(isLiveValue({ [Symbol.for('umber-style.live-value')]: true })).toBe(true)
    expect([isLiveValue('var(--x)'), isLiveValue(null), isLiveValue(3)]).toEqual([
      false,
      false,
      false,
    ])
  })

  it('throws for a number that is not finite and for a unit that is not one', () => {
    expect(() => createLiveValue('--a', Number.NaN)).toThrow(
      new TypeError('useStyleValue(): a value must be a finite number, got NaN.')
    )
    expect(() => createLiveValue('--a', '1' as unknown as number)).toThrow(TypeError)
    expect(() => writeLiveValue(createLiveValue('--a', 0), Infinity)).toThrow(TypeError)
    expect(() => createLiveValue('--a', 0, 'p x')).toThrow(
      new TypeError('useStyleValue(): the unit "p x" is not one: use % or letters, such as px.')
    )
  })

  it('is an operand of the helpers of tokens, as the reference to its variable', () => {
    const left = createLiveValue('--a-value-1', 0)
    expect(multiply(left, 2)).toBe('calc(var(--a-value-1, 0) * 2)')
    expect(divide(left, 2)).toBe('calc(var(--a-value-1, 0) / 2)')
    expect(negate(left)).toBe('calc(var(--a-value-1, 0) * -1)')
    expect(add(left)).toBe('var(--a-value-1, 0)')
    expect(add(left, '1px')).toBe('calc(var(--a-value-1, 0) + 1px)')
    expect(subtract(left, 4)).toBe('calc(var(--a-value-1, 0) - 4px)')
    expect(subtract('100%', left)).toBe('calc(100% - var(--a-value-1, 0))')
  })
})

describe('a live value of text', () => {
  it('holds a colour, a length or a list, and is the reference with the first text as its fallback', () => {
    const colour = createLiveText('--a-value-1', '#000')
    expect(String(colour)).toBe('var(--a-value-1, #000)')
    expect(colour.get()).toBe('#000')
    expect(readLiveText(colour)).toBe('#000')
    expect(Object.keys(colour)).toEqual([
      'name',
      'reference',
      'unit',
      'isText',
      'current',
      'isRooted',
    ])
    expect(writeLiveValue(colour, 'oklab(0.5 0.1 -0.1 / 50%)')).toBe('oklab(0.5 0.1 -0.1 / 50%)')
    expect(colour.get()).toBe('oklab(0.5 0.1 -0.1 / 50%)')
    expect(String(colour)).toBe('var(--a-value-1, #000)')
    expect(createLiveText('--a-value-2', '10px 20px').get()).toBe('10px 20px')
    expect(createLiveText('--a-value-3', 'url("a(b)") [x]').get()).toBe('url("a(b)") [x]')
    expect(add(createLiveText('--a-value-4', '2rem'), '1px')).toBe(
      'calc(var(--a-value-4, 2rem) + 1px)'
    )
  })

  it.each([
    ['', 'empty'],
    ['  ', 'empty'],
    ['red; color: blue', ';'],
    ['red} a{b:c', '}'],
    ['{red', '{'],
    ['red !important', '!'],
    ['a\\b', 'a backslash'],
    ['red\nblue', 'a newline'],
    ['red\rblue', 'a return'],
    ['red /* x */', 'a comment'],
    ['red</style><script>x()</script>', 'a closing style tag'],
  ])('throws for %j: not one declaration value (%s)', (text) => {
    expect(() => createLiveText('--a', text)).toThrow(TypeError)
    expect(() => writeLiveValue(createLiveText('--a', 'red'), text)).toThrow(
      /must be one declaration value/
    )
  })

  it.each(['rgb(1, 2', 'a)', 'a]', 'a(]', 'a[)', '"red', "'red", 'a("b)'])(
    'throws for %j: quotes or brackets that are not closed',
    (text) => {
      expect(() => createLiveText('--a', text)).toThrow(/not closed/)
    }
  )

  it('tells a percentage from other text', () => {
    expect(['10%', '-.5%', '4.%'].map(isLivePercent)).toEqual([true, true, true])
    expect(['10px', '10px 5%', '%', ''].map(isLivePercent)).toEqual([false, false, false, false])
  })

  it('throws for a number or a non-string where the value is text, and for text where it is a number', () => {
    const colour = createLiveText('--a', 'red')
    expect(() => writeLiveValue(colour, 3)).toThrow(TypeError)
    expect(() => createLiveText('--a', 3 as unknown as string)).toThrow(TypeError)
    expect(() => writeLiveValue(createLiveValue('--a', 1), 'red')).toThrow(TypeError)
    expect(colour.get()).toBe('red')
  })

  it('is declared with setProperty on an empty :root rule, never as text of a rule', () => {
    const cache = createCache({ prefix: 'lt', hasLayers: false })
    const colour = createLiveText('--lt-value-1', 'rgb(0, 0, 0)')
    const rule = declareLiveValue(cache, colour)
    const [declared] = readValueRules('lt') as CSSStyleRule[]
    expect(declared.style.getPropertyValue('--lt-value-1')).toBe('rgb(0, 0, 0)')
    // Read where the engine cannot see the element, the value keeps its rule in step.
    rootLiveName('--lt-value-1')
    rule.set(writeLiveValue(colour, '#fff'))
    expect(readValueRules('lt')).toHaveLength(1)
    expect(declared.style.getPropertyValue('--lt-value-1')).toBe('#fff')
  })

  it('writes the rule empty first: the insertRule call never holds the text', () => {
    const cache = createCache({ prefix: 'lx', hasLayers: false })
    const insert = vi.spyOn(CSSStyleSheet.prototype, 'insertRule')
    declareLiveValue(cache, createLiveText('--lx-value-1', 'red'))
    expect(insert.mock.calls.map(([text]) => text)).toEqual([':root{}'])
    insert.mockRestore()
  })
})

describe('the rule of a live value', () => {
  it('declares the variable on :root in the theme layer, in the element of the values, and changes it in place', () => {
    const cache = createCache({ prefix: 'lv', nonce: 'n0nce' })
    const left = createLiveValue('--lv-value-1', 4, 'px')
    const rule = declareLiveValue(cache, left)
    const element = document.head.querySelector('style[data-style="lv-values"]')
    expect(element?.getAttribute('nonce')).toBe('n0nce')
    const [outer] = readValueRules('lv') as CSSGroupingRule[]
    expect(outer.cssText.replaceAll(/\s+/g, '')).toBe('@layerlv-theme{:root{--lv-value-1:4px;}}')
    rootLiveName('--lv-value-1')
    rule.set(writeLiveValue(left, 9))
    expect(readValueRules('lv')).toEqual([outer])
    expect((outer.cssRules[0] as CSSStyleRule).style.getPropertyValue('--lv-value-1')).toBe('9px')
    rule.remove()
    rule.remove()
    expect(readValueRules('lv')).toEqual([])
  })

  it('makes the element of the values with the nonce of the page when the cache has none', () => {
    const script = document.createElement('script')
    script.setAttribute('nonce', 'page')
    document.head.append(script)
    declareLiveValue(createCache({ prefix: 'lp' }), createLiveValue('--lp-value-1', 1))
    declareLiveValue(
      createCache({ prefix: 'lo', nonce: 'mine' }),
      createLiveValue('--lo-value-1', 1)
    )
    const readNonce = (key: string) =>
      document.head.querySelector(`style[data-style="${key}"]`)?.getAttribute('nonce')
    expect(readNonce('lp-values')).toBe('page')
    expect(readNonce('lo-values')).toBe('mine')
  })

  it('puts each value in a rule of its own, in one element, outside every layer without layers', () => {
    const cache = createCache({ prefix: 'lw', hasLayers: false })
    const first = declareLiveValue(cache, createLiveValue('--lw-value-1', 1))
    rootLiveName('--lw-value-1')
    declareLiveValue(cache, createLiveValue('--lw-value-2', 2))
    expect(document.head.querySelectorAll('style[data-style="lw-values"]')).toHaveLength(1)
    const rules = readValueRules('lw') as CSSStyleRule[]
    expect(rules.map((rule) => rule.style.getPropertyValue(rule.style[0]))).toEqual(['1', '2'])
    first.set('5')
    expect(rules[0].style.getPropertyValue('--lw-value-1')).toBe('5')
    first.remove()
    expect((readValueRules('lw') as CSSStyleRule[]).map((rule) => rule.selectorText)).toEqual([
      ':root',
    ])
  })

  it('goes into the document of the cache, and leaves a rule that was taken out already', () => {
    const iframe = document.createElement('iframe')
    document.body.appendChild(iframe)
    const frame = iframe.contentDocument as Document
    const cache = createCache({ prefix: 'lf', sheet: createDomSheet('lf', frame.head) })
    const rule = declareLiveValue(cache, createLiveValue('--lf-value-1', 1))
    expect(readValueRules('lf', frame)).toHaveLength(1)
    expect(readValueRules('lf')).toEqual([])
    const sheet = (frame.head.querySelector('style[data-style="lf-values"]') as HTMLStyleElement)
      .sheet as CSSStyleSheet
    sheet.deleteRule(0)
    rule.remove()
    expect(readValueRules('lf', frame)).toEqual([])
  })

  it('makes no rule where the cache has no document', () => {
    const cache = {
      ...createCache({ prefix: 'ln', sheet: createMemorySheet() }),
      document: undefined,
    }
    const rule = declareLiveValue(cache, createLiveValue('--ln-value-1', 1))
    rule.set('2')
    rule.remove()
    expect(document.head.querySelector('style')).toBeNull()
  })
})

describe('the elements of a live value', () => {
  const makeElement = () => document.createElement('div')
  const readProperty = (element: HTMLElement, name: string) => element.style.getPropertyValue(name)

  it('writes the variable on an attached element at once, then on each set, and leaves the rule on :root as it is', () => {
    const cache = createCache({ prefix: 'ea', hasLayers: false })
    const left = createLiveValue('--ea-value-1', 4, 'px')
    const rule = declareLiveValue(cache, left)
    const element = makeElement()
    rule.attach(element)
    expect(readProperty(element, '--ea-value-1')).toBe('4px')
    rule.set(writeLiveValue(left, 9))
    expect(readProperty(element, '--ea-value-1')).toBe('9px')
    const [declared] = readValueRules('ea') as CSSStyleRule[]
    expect(declared.style.getPropertyValue('--ea-value-1')).toBe('4px')
  })

  it('takes the variable off a detached element, and leaves an element that was never attached', () => {
    const cache = createCache({ prefix: 'eb', hasLayers: false })
    const left = createLiveValue('--eb-value-1', 1)
    const rule = declareLiveValue(cache, left)
    const attached = makeElement()
    const other = makeElement()
    other.style.setProperty('--eb-value-1', 'mine')
    rule.attach(attached)
    rule.detach(attached)
    rule.detach(other)
    expect(readProperty(attached, '--eb-value-1')).toBe('')
    expect(readProperty(other, '--eb-value-1')).toBe('mine')
    rule.set('7')
    expect(readProperty(attached, '--eb-value-1')).toBe('')
  })

  it('takes the variable off every attached element when its rule is removed', () => {
    const cache = createCache({ prefix: 'ec', hasLayers: false })
    const rule = declareLiveValue(cache, createLiveValue('--ec-value-1', 1))
    const element = makeElement()
    rule.attach(element)
    rule.remove()
    expect(readProperty(element, '--ec-value-1')).toBe('')
    rule.detach(element)
    expect(readProperty(element, '--ec-value-1')).toBe('')
  })

  it('keeps the rule on :root in step once the value is read where the engine cannot see the element, and brings it up to date at that moment', () => {
    const cache = createCache({ prefix: 'ed', hasLayers: false })
    const left = createLiveValue('--ed-value-1', 1)
    const rule = declareLiveValue(cache, left)
    const [declared] = readValueRules('ed') as CSSStyleRule[]
    rule.attach(makeElement())
    rule.set(writeLiveValue(left, 5))
    expect(declared.style.getPropertyValue('--ed-value-1')).toBe('1')
    // Text of the reference, in a template or a calc, roots nothing by itself.
    expect(`${left}`).toBe('var(--ed-value-1, 1)')
    expect(declared.style.getPropertyValue('--ed-value-1')).toBe('1')
    rootLiveName('--ed-value-1')
    expect(declared.style.getPropertyValue('--ed-value-1')).toBe('5')
    rule.set(writeLiveValue(left, 6))
    expect(declared.style.getPropertyValue('--ed-value-1')).toBe('6')
  })

  it('changes the rule on :root on each set while no element is attached, and holds the current value when the last one detaches', () => {
    const cache = createCache({ prefix: 'ef', hasLayers: false })
    const left = createLiveValue('--ef-value-1', 1, 'px')
    const rule = declareLiveValue(cache, left)
    const [declared] = readValueRules('ef') as CSSStyleRule[]
    rule.set(writeLiveValue(left, 5))
    expect(declared.style.getPropertyValue('--ef-value-1')).toBe('5px')
    const first = makeElement()
    const second = makeElement()
    rule.attach(first)
    rule.attach(second)
    rule.set(writeLiveValue(left, 6))
    expect(declared.style.getPropertyValue('--ef-value-1')).toBe('5px')
    rule.detach(first)
    expect(declared.style.getPropertyValue('--ef-value-1')).toBe('5px')
    rule.set(writeLiveValue(left, 7))
    rule.detach(second)
    expect(declared.style.getPropertyValue('--ef-value-1')).toBe('7px')
    rule.set(writeLiveValue(left, 8))
    expect(declared.style.getPropertyValue('--ef-value-1')).toBe('8px')
  })

  it('keeps the rule in step on every set for a rooted value, with elements attached or not', () => {
    const cache = createCache({ prefix: 'eg', hasLayers: false })
    const left = createLiveValue('--eg-value-1', 1)
    const rule = declareLiveValue(cache, left)
    const [declared] = readValueRules('eg') as CSSStyleRule[]
    rootLiveName('--eg-value-1')
    const element = makeElement()
    rule.attach(element)
    rule.set(writeLiveValue(left, 2))
    expect(declared.style.getPropertyValue('--eg-value-1')).toBe('2')
    rule.detach(element)
    rule.set(writeLiveValue(left, 3))
    expect(declared.style.getPropertyValue('--eg-value-1')).toBe('3')
  })

  it('keeps the rule in step from the start for a value read so before it was declared', () => {
    const cache = createCache({ prefix: 'ee', hasLayers: false })
    rootLiveName('--ee-value-1')
    const value = createLiveValue('--ee-value-1', 1)
    const rule = declareLiveValue(cache, value)
    rule.set(writeLiveValue(value, 8))
    const [declared] = readValueRules('ee') as CSSStyleRule[]
    expect(declared.style.getPropertyValue('--ee-value-1')).toBe('8')
  })

  it('runs a read as a styled component reads, and ends the stretch when it throws', () => {
    expect(readAsAttached(() => isAttachedRead())).toBe(true)
    expect(() =>
      readAsAttached(() => {
        throw new Error('x')
      })
    ).toThrow('x')
    expect(isAttachedRead()).toBe(false)
  })

  it('does nothing for an element where the cache has no document', () => {
    const cache = {
      ...createCache({ prefix: 'eg', sheet: createMemorySheet() }),
      document: undefined,
    }
    const rule = declareLiveValue(cache, createLiveValue('--eg-value-1', 1))
    const element = makeElement()
    rule.attach(element)
    rule.detach(element)
    expect(readProperty(element, '--eg-value-1')).toBe('')
  })
})
