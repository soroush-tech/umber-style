import { IN_VIEW_ATTRIBUTE, enterTrigger, observeInView, resetInView } from './inView'

/** An element as the observer sees it: a class selector it matches, attributes, and the animations it runs. */
class FakeElement {
  readonly nodeType = 1
  readonly attributes = new Set<string>()
  readonly animations: { animationName?: string; currentTime: number }[] = []
  constructor(
    readonly className: string,
    readonly children: FakeElement[] = []
  ) {}
  matches(selector: string): boolean {
    if (selector === '') throw new SyntaxError('an empty selector list')
    return selector.split(',').some((part) => part.trim() === `.${this.className}`)
  }
  querySelectorAll(selector: string): FakeElement[] {
    return this.children.filter((child) => child.matches(selector))
  }
  setAttribute(name: string): void {
    this.attributes.add(name)
  }
  removeAttribute(name: string): void {
    this.attributes.delete(name)
  }
  hasAttribute(name: string): boolean {
    return this.attributes.has(name)
  }
  getAnimations() {
    return this.animations
  }
}

/** A `<style>` or `<link>`: the node that brings a stylesheet in. */
class FakeSheetNode extends FakeElement {
  readonly listeners: (() => void)[] = []
  constructor(readonly localName: 'style' | 'link') {
    super('')
  }
  override matches(selector: string): boolean {
    return selector.startsWith(this.localName) || selector.startsWith('style')
  }
  addEventListener(_type: string, listener: () => void): void {
    this.listeners.push(listener)
  }
}

class FakeIntersectionObserver {
  static last: FakeIntersectionObserver | undefined
  readonly observed = new Set<unknown>()
  disconnected = false
  constructor(readonly callback: (entries: unknown[]) => void) {
    FakeIntersectionObserver.last = this
  }
  observe(element: unknown): void {
    this.observed.add(element)
  }
  unobserve(element: unknown): void {
    this.observed.delete(element)
  }
  disconnect(): void {
    this.disconnected = true
  }
  emit(target: FakeElement, isIntersecting: boolean): void {
    this.callback([{ target, isIntersecting }])
  }
}

class FakeMutationObserver {
  static last: FakeMutationObserver | undefined
  options: unknown
  disconnected = false
  constructor(readonly callback: (records: unknown[]) => void) {
    FakeMutationObserver.last = this
  }
  observe(_root: unknown, options: unknown): void {
    this.options = options
  }
  disconnect(): void {
    this.disconnected = true
  }
  add(...nodes: unknown[]): void {
    this.callback([{ addedNodes: nodes }])
  }
}

/** A style rule of a stylesheet, as the CSSOM gives it. */
const styleRule = (selectorText: string, repeat = false) => ({
  selectorText,
  style: { getPropertyValue: () => (repeat ? ' repeat' : '') },
})

/** A grouping rule (`@supports`, `@media`, `@layer`) around other rules. */
const group = (...cssRules: unknown[]) => ({ cssRules })

let page: FakeElement[]
let sheets: { cssRules: unknown }[]
let adopted: { cssRules: unknown }[] | undefined
const documentStub = {
  querySelectorAll: (selector: string) => page.filter((element) => element.matches(selector)),
  get styleSheets() {
    return sheets
  },
  get adoptedStyleSheets() {
    return adopted
  },
}

/** The fallback rule of a class, as a browser without the native trigger holds it. */
const fallbackSheet = (...rules: unknown[]) => ({ cssRules: [group(...rules)] })

/** Lets the scan that a rule write schedules run. */
const settle = () => Promise.resolve()

/** What the handler of an enter value writes when the engine writes its rule: the handler is read off the value. */
function write(selector: string, trigger: string): unknown {
  const value = enterTrigger(trigger) as never as {
    handler: { declaration: (property: string, value: unknown, selector: string) => unknown }
  }
  return value.handler.declaration('animation-trigger', value, selector)
}

beforeEach(() => {
  page = []
  sheets = []
  adopted = []
  FakeIntersectionObserver.last = undefined
  FakeMutationObserver.last = undefined
  vi.stubGlobal('document', documentStub)
  vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver)
  vi.stubGlobal('MutationObserver', FakeMutationObserver)
})

afterEach(() => {
  resetInView()
  vi.unstubAllGlobals()
})

describe('enterTrigger', () => {
  it('is a marked value whose handler writes the trigger as the declaration', () => {
    expect(enterTrigger('--a-enter play-once')).toHaveProperty('mark', 'motion-enter')
    expect(write('.a', '--a-enter play-once')).toEqual(['animation-trigger', '--a-enter play-once'])
  })

  it('says that its handler has to run in the browser, so that a build leaves it there', () => {
    expect(enterTrigger('--a-enter play-once')).toHaveProperty('handler.hasBrowserEffect', true)
  })

  it('starts the observer in a browser when its rule is written, whatever selector it is given', async () => {
    const element = new FakeElement('a')
    page = [element, new FakeElement('other')]
    sheets = [fallbackSheet(styleRule('.a[data-umber-in-view]'))]
    write('&', '--a-enter play-once')
    expect(FakeMutationObserver.last?.options).toEqual({ childList: true, subtree: true })
    expect(FakeIntersectionObserver.last?.observed).toEqual(new Set([element]))
  })

  it('looks for the rule after it is in its sheet, once for many writes', async () => {
    const element = new FakeElement('a')
    page = [element]
    write('&', 't')
    expect(FakeIntersectionObserver.last?.observed.size).toBe(0)
    sheets = [fallbackSheet(styleRule('.a[data-umber-in-view]'))]
    write('.a', 't')
    write('.a', 't')
    await settle()
    expect(FakeIntersectionObserver.last?.observed).toEqual(new Set([element]))
  })

  it('does nothing on the server, where there is no document', async () => {
    vi.stubGlobal('document', undefined)
    expect(write('.a', '--a-enter play-once')).toEqual(['animation-trigger', '--a-enter play-once'])
    await settle()
    expect(FakeIntersectionObserver.last).toBeUndefined()
  })
})

describe('the start by a call of on()', () => {
  /** A browser's answer to whether it has the native trigger. */
  const stubNative = (isNative: boolean) => vi.stubGlobal('CSS', { supports: () => isNative })

  it('starts the observer with no rule written, and finds the rules of the page', () => {
    const element = new FakeElement('a')
    page = [element]
    sheets = [fallbackSheet(styleRule('.a[data-umber-in-view]'))]
    stubNative(false)
    enterTrigger('t')
    expect(FakeIntersectionObserver.last?.observed).toEqual(new Set([element]))
  })

  it('starts once', () => {
    enterTrigger('t')
    const first = FakeIntersectionObserver.last
    enterTrigger('t')
    expect(FakeIntersectionObserver.last).toBe(first)
  })

  it('starts nothing where the browser has the native trigger', async () => {
    stubNative(true)
    enterTrigger('t')
    await settle()
    expect(FakeIntersectionObserver.last).toBeUndefined()
    expect(FakeMutationObserver.last).toBeUndefined()
  })

  it('starts nothing when a rule is written where the browser has the native trigger', async () => {
    const element = new FakeElement('a')
    page = [element]
    sheets = [fallbackSheet(styleRule('.a[data-umber-in-view]'))]
    stubNative(true)
    write('.a', 't')
    await settle()
    expect(FakeIntersectionObserver.last).toBeUndefined()
    expect(FakeMutationObserver.last).toBeUndefined()
  })

  it('still looks for a rule that is written while an observer started by hand runs there', async () => {
    const element = new FakeElement('a')
    page = [element]
    stubNative(true)
    observeInView(documentStub as never)
    sheets = [fallbackSheet(styleRule('.a[data-umber-in-view]'))]
    write('.a', 't')
    await settle()
    expect(FakeIntersectionObserver.last?.observed).toEqual(new Set([element]))
  })

  it.each(['document', 'IntersectionObserver', 'MutationObserver'])(
    'does nothing, and does not throw, where there is no %s',
    async (name) => {
      vi.stubGlobal(name, undefined)
      expect(() => write('.a', 't')).not.toThrow()
      await settle()
      expect(FakeIntersectionObserver.last).toBeUndefined()
    }
  )
})

describe('the stylesheet scan', () => {
  it('finds the in-view rules of the adopted style sheets', () => {
    const element = new FakeElement('a')
    page = [element]
    adopted = [fallbackSheet(styleRule('.a[data-umber-in-view]'))]
    observeInView(documentStub as never)
    expect(FakeIntersectionObserver.last?.observed).toEqual(new Set([element]))
  })

  it('reads a document that has no adopted style sheets', () => {
    const element = new FakeElement('a')
    page = [element]
    adopted = undefined
    sheets = [fallbackSheet(styleRule('.a[data-umber-in-view]'))]
    observeInView(documentStub as never)
    expect(FakeIntersectionObserver.last?.observed).toEqual(new Set([element]))
  })

  it('scans again when a link that was in the page before the start has loaded', async () => {
    const element = new FakeElement('a')
    const link = new FakeSheetNode('link')
    page = [element, link]
    observeInView(documentStub as never)
    sheets = [fallbackSheet(styleRule('.a[data-umber-in-view]'))]
    link.listeners.forEach((listener) => listener())
    await settle()
    expect(FakeIntersectionObserver.last?.observed).toEqual(new Set([element]))
  })

  it('finds the element selectors of in-view rules in nested grouping rules and comma lists', () => {
    const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((name) => new FakeElement(name))
    page = [a, b, c, d, new FakeElement('other')]
    sheets = [
      {
        cssRules: [
          styleRule('.other'),
          group(group(styleRule('.a[data-umber-in-view]'))),
          styleRule('.b[data-umber-in-view], .c[data-umber-in-view]'),
          styleRule(':is(.x, .y) .d[data-umber-in-view], [data-umber-in-view]'),
          { href: 'an @import rule' },
        ],
      },
    ]
    observeInView(documentStub as never)
    expect(FakeIntersectionObserver.last?.observed).toEqual(new Set([a, b, c]))
  })

  it('skips a sheet whose rules cannot be read, and goes on with the others', () => {
    const element = new FakeElement('a')
    page = [element]
    sheets = [
      {
        get cssRules(): unknown {
          throw new DOMException('cross-origin', 'SecurityError')
        },
      },
      fallbackSheet(styleRule('.a[data-umber-in-view]')),
    ]
    observeInView(documentStub as never)
    expect(FakeIntersectionObserver.last?.observed).toEqual(new Set([element]))
  })

  it('watches nothing when no rule is an in-view rule', () => {
    page = [new FakeElement('a')]
    sheets = [fallbackSheet(styleRule('.a'))]
    observeInView(documentStub as never)
    expect(FakeIntersectionObserver.last?.observed.size).toBe(0)
  })

  it('does not stop on a selector the browser does not take', () => {
    page = [new FakeElement('a')]
    documentStub.querySelectorAll = (selector) => {
      if (selector.startsWith('link')) return []
      throw new SyntaxError('invalid selector')
    }
    sheets = [fallbackSheet(styleRule('.a[data-umber-in-view]'))]
    try {
      expect(() => observeInView(documentStub as never)).not.toThrow()
    } finally {
      documentStub.querySelectorAll = (selector) =>
        page.filter((element) => element.matches(selector))
    }
  })

  it('scans again when a style element or a text inside one is added, and when a link has loaded', async () => {
    const element = new FakeElement('a')
    page = [element]
    observeInView(documentStub as never)
    const mutation = FakeMutationObserver.last as FakeMutationObserver
    const intersection = FakeIntersectionObserver.last as FakeIntersectionObserver
    sheets = [fallbackSheet(styleRule('.a[data-umber-in-view]'))]
    mutation.add(new FakeSheetNode('style'))
    expect(intersection.observed.size).toBe(0)
    await settle()
    expect(intersection.observed).toEqual(new Set([element]))

    const second = new FakeElement('b')
    page = [element, second]
    sheets = [fallbackSheet(styleRule('.b[data-umber-in-view]'))]
    const text = { nodeType: 3, parentElement: new FakeSheetNode('style') }
    mutation.add(text)
    await settle()
    expect(intersection.observed).toEqual(new Set([element, second]))

    const third = new FakeElement('c')
    page = [third]
    const link = new FakeSheetNode('link')
    mutation.add(link)
    await settle()
    sheets = [fallbackSheet(styleRule('.c[data-umber-in-view]'))]
    link.listeners.forEach((listener) => listener())
    await settle()
    expect(intersection.observed.has(third)).toBe(true)
  })

  it('does nothing for a scan scheduled before the observer was stopped', async () => {
    write('&', 't')
    resetInView()
    await settle()
    expect(FakeIntersectionObserver.last?.observed.size).toBe(0)
  })
})

describe('the observer', () => {
  /** An element that the sheet of a fallback rule names, observed. */
  function observed(repeat: boolean, element = new FakeElement('a')) {
    page = [element]
    sheets = [fallbackSheet(styleRule('.a[data-umber-in-view]', repeat))]
    observeInView(documentStub as never)
    return { element, observer: FakeIntersectionObserver.last as FakeIntersectionObserver }
  }

  it('sets the attribute on entry and lets go of an element that is not repeated', () => {
    const { element, observer } = observed(false)
    observer.emit(element, true)
    expect(element.hasAttribute(IN_VIEW_ATTRIBUTE)).toBe(true)
    expect(observer.observed.has(element)).toBe(false)
  })

  it('keeps watching a repeated element, removes the attribute on leaving and rewinds its animations', () => {
    const element = new FakeElement('a')
    element.animations.push({ animationName: 'k', currentTime: 400 }, { currentTime: 90 })
    const { observer } = observed(true, element)
    observer.emit(element, true)
    expect(element.hasAttribute(IN_VIEW_ATTRIBUTE)).toBe(true)
    expect(observer.observed.has(element)).toBe(true)
    observer.emit(element, false)
    expect(element.hasAttribute(IN_VIEW_ATTRIBUTE)).toBe(false)
    // Only a CSS animation is rewound: a transition has no animation name.
    expect(element.animations.map((item) => item.currentTime)).toEqual([0, 90])
  })

  it('rewinds an animation before it is paused too, for a browser that ignores it once it is', () => {
    const element = new FakeElement('a')
    let time = 400
    element.animations.push({
      animationName: 'k',
      get currentTime() {
        return time
      },
      set currentTime(next: number) {
        if (element.hasAttribute(IN_VIEW_ATTRIBUTE)) time = next
      },
    })
    const { observer } = observed(true, element)
    observer.emit(element, true)
    observer.emit(element, false)
    expect(time).toBe(0)
  })

  it('ignores leaving an element that was never in view, and works where there is no getAnimations', () => {
    const element = new FakeElement('a')
    ;(element as { getAnimations?: unknown }).getAnimations = undefined
    const { observer } = observed(true, element)
    observer.emit(element, false)
    expect(element.hasAttribute(IN_VIEW_ATTRIBUTE)).toBe(false)
    observer.emit(element, true)
    observer.emit(element, false)
    expect(element.hasAttribute(IN_VIEW_ATTRIBUTE)).toBe(false)
  })

  it('picks up elements added later: the node, and the ones inside it; and skips other nodes', () => {
    observed(false, new FakeElement('none'))
    const mutation = FakeMutationObserver.last as FakeMutationObserver
    const intersection = FakeIntersectionObserver.last as FakeIntersectionObserver
    const inner = new FakeElement('a')
    const wrapper = new FakeElement('wrapper', [inner])
    const added = new FakeElement('a')
    mutation.add({ nodeType: 3 }, wrapper, added)
    expect(intersection.observed).toEqual(new Set([inner, added]))
  })
})

describe('observeInView', () => {
  it('starts for a root of its own, once, and its stop disconnects both observers', () => {
    const element = new FakeElement('a')
    page = [element]
    const stop = observeInView(documentStub as never)
    expect(observeInView(documentStub as never)).toBe(stop)
    // No rule is found: nothing is watched yet.
    expect(FakeIntersectionObserver.last?.observed.size).toBe(0)
    const intersection = FakeIntersectionObserver.last as FakeIntersectionObserver
    const mutation = FakeMutationObserver.last as FakeMutationObserver
    stop()
    expect(intersection.disconnected).toBe(true)
    expect(mutation.disconnected).toBe(true)
    // Stopping twice is harmless.
    stop()
  })

  it('has no effect on a node added while no selector is known', () => {
    observeInView(documentStub as never)
    const mutation = FakeMutationObserver.last as FakeMutationObserver
    mutation.add(new FakeElement(''))
    expect(FakeIntersectionObserver.last?.observed.size).toBe(0)
  })
})
