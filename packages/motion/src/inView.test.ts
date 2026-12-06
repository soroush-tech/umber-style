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

let page: FakeElement[]
const documentStub = {
  querySelectorAll: (selector: string) => page.filter((element) => element.matches(selector)),
}

/** What the handler of an enter value writes when the engine writes its rule: the handler is read off the value. */
function write(selector: string, trigger: string, repeat: boolean): unknown {
  const value = enterTrigger(trigger, repeat) as never as {
    handler: { declaration: (property: string, value: unknown, selector: string) => unknown }
  }
  return value.handler.declaration('animation-trigger', value, selector)
}

beforeEach(() => {
  page = []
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
    expect(enterTrigger('--a-enter play-once', false)).toHaveProperty('mark', 'motion-enter')
    expect(write('.a', '--a-enter play-once', false)).toEqual([
      'animation-trigger',
      '--a-enter play-once',
    ])
  })

  it('starts the observer in a browser when its rule is written, and finds the elements already there', () => {
    const element = new FakeElement('a')
    page = [element, new FakeElement('other')]
    write('.a', '--a-enter play-once', false)
    expect(FakeIntersectionObserver.last?.observed).toEqual(new Set([element]))
    expect(FakeMutationObserver.last?.options).toEqual({ childList: true, subtree: true })
  })

  it('scans again for the selector of a second rule, and watches each element once', () => {
    const first = new FakeElement('a')
    const second = new FakeElement('b')
    page = [first, second]
    write('.a', '--a-enter play-once', false)
    write('.b', '--b-enter play-once', false)
    write('.b', '--b-enter play-once', false)
    expect(FakeIntersectionObserver.last?.observed).toEqual(new Set([first, second]))
  })

  it('does nothing on the server, where there is no document', () => {
    vi.stubGlobal('document', undefined)
    expect(write('.a', '--a-enter play-once', false)).toEqual([
      'animation-trigger',
      '--a-enter play-once',
    ])
    expect(FakeIntersectionObserver.last).toBeUndefined()
  })
})

describe('the observer', () => {
  it('sets the attribute on entry and lets go of an element that is not repeated', () => {
    const element = new FakeElement('a')
    page = [element]
    write('.a', 't', false)
    const observer = FakeIntersectionObserver.last as FakeIntersectionObserver
    observer.emit(element, true)
    expect(element.hasAttribute(IN_VIEW_ATTRIBUTE)).toBe(true)
    expect(observer.observed.has(element)).toBe(false)
  })

  it('keeps watching a repeated element, removes the attribute on leaving and rewinds its animations', () => {
    const element = new FakeElement('a')
    element.animations.push({ animationName: 'k', currentTime: 400 }, { currentTime: 90 })
    page = [element]
    write('.a', 't', true)
    const observer = FakeIntersectionObserver.last as FakeIntersectionObserver
    observer.emit(element, true)
    expect(element.hasAttribute(IN_VIEW_ATTRIBUTE)).toBe(true)
    expect(observer.observed.has(element)).toBe(true)
    observer.emit(element, false)
    expect(element.hasAttribute(IN_VIEW_ATTRIBUTE)).toBe(false)
    // Only a CSS animation is rewound: a transition has no animation name.
    expect(element.animations.map((item) => item.currentTime)).toEqual([0, 90])
  })

  it('ignores leaving an element that was never in view, and works where there is no getAnimations', () => {
    const element = new FakeElement('a')
    ;(element as { getAnimations?: unknown }).getAnimations = undefined
    page = [element]
    write('.a', 't', true)
    const observer = FakeIntersectionObserver.last as FakeIntersectionObserver
    observer.emit(element, false)
    expect(element.hasAttribute(IN_VIEW_ATTRIBUTE)).toBe(false)
    observer.emit(element, true)
    observer.emit(element, false)
    expect(element.hasAttribute(IN_VIEW_ATTRIBUTE)).toBe(false)
  })

  it('picks up elements added later: the node, and the ones inside it; and skips other nodes', () => {
    write('.a', 't', false)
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
    // No selector is registered: nothing is watched yet.
    expect(FakeIntersectionObserver.last?.observed.size).toBe(0)
    const intersection = FakeIntersectionObserver.last as FakeIntersectionObserver
    const mutation = FakeMutationObserver.last as FakeMutationObserver
    stop()
    expect(intersection.disconnected).toBe(true)
    expect(mutation.disconnected).toBe(true)
    // Stopping twice is harmless.
    stop()
  })

  it('has no effect on a node added while no selector is registered', () => {
    observeInView(documentStub as never)
    const mutation = FakeMutationObserver.last as FakeMutationObserver
    const added = new FakeElement('')
    added.matches = () => {
      throw new SyntaxError('an empty selector list')
    }
    mutation.add(added)
    expect(FakeIntersectionObserver.last?.observed.size).toBe(0)
  })
})
