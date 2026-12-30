import { resetInView } from './inView'
import { InViewStarter } from './InViewStarter'

/** How many intersection observers were made: one for each start of the runtime. */
let started = 0

class CountedIntersectionObserver {
  constructor() {
    started++
  }
  observe(): void {}
  disconnect(): void {}
}

class SilentMutationObserver {
  observe(): void {}
  disconnect(): void {}
}

const documentStub = { querySelectorAll: () => [], styleSheets: [] }

/** A browser's answer to whether it has the native trigger. */
const stubNative = (isNative: boolean) => vi.stubGlobal('CSS', { supports: () => isNative })

beforeEach(() => {
  started = 0
  vi.stubGlobal('document', documentStub)
  vi.stubGlobal('IntersectionObserver', CountedIntersectionObserver)
  vi.stubGlobal('MutationObserver', SilentMutationObserver)
})

afterEach(() => {
  resetInView()
  vi.unstubAllGlobals()
})

describe('InViewStarter', () => {
  it('starts the observer once, however many are rendered, and renders nothing', () => {
    stubNative(false)
    expect([InViewStarter(), InViewStarter()]).toEqual([null, null])
    expect(started).toBe(1)
  })

  it('starts the observer where the browser cannot be asked about the native trigger', () => {
    vi.stubGlobal('CSS', undefined)
    InViewStarter()
    expect(started).toBe(1)
  })

  it('starts nothing where the browser has the native trigger', () => {
    stubNative(true)
    InViewStarter()
    expect(started).toBe(0)
  })

  it('does nothing on a server, where there is no document', () => {
    vi.stubGlobal('document', undefined)
    expect(InViewStarter()).toBeNull()
    expect(started).toBe(0)
  })
})
