import { createDevChecker } from './devChecks'
import * as missing from './findMissingStyles'

/** The check of `page` for `prefix`, asked with `check(rules?)`. */
const createPageCheck = (prefix: string, delay: number, page: Document, interval: number) =>
  createDevChecker(prefix, delay, page, undefined, interval)

vi.mock('./findMissingStyles', async (original) => {
  const actual = await original<typeof import('./findMissingStyles')>()
  return { ...actual, scanMissingStyles: vi.fn(actual.scanMissingStyles) }
})

const scan = vi.mocked(missing.scanMissingStyles)

/** The elements that the nth scan was asked about: undefined for a scan of the whole page. */
function scanned(index: number): readonly Element[] | undefined {
  const elements = scan.mock.calls[index][1]?.elements
  return elements ? [...elements] : undefined
}

const MISSING =
  ': if it is the class of a sheet entry passed as text (String(entry), entry.className), use the entry itself where the style is used, importing its sheet there: a class name carries no rule'

beforeEach(() => {
  vi.useFakeTimers()
  scan.mockClear()
})

afterEach(() => {
  document.head.innerHTML = ''
  document.body.innerHTML = ''
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function addStyle(css: string): HTMLStyleElement {
  const element = document.createElement('style')
  element.setAttribute('data-style', 'u')
  element.textContent = css
  document.head.appendChild(element)
  return element
}

/** Takes the mutations that jsdom holds for the observer, so that a test sees them without waiting. */
const flush = () => Promise.resolve()

describe('the page check, over a large page', () => {
  // Hundreds of timer steps over a large page: room for a loaded machine, so that a slow run is not cut off
  // and left adding elements while the next tests run.
  it(
    'scans the whole page once, then only what changed, at most once every interval',
    { timeout: 30_000 },
    async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const style = addStyle('.u-a{color:red;}')
      document.body.innerHTML = '<p class="u-a"></p>'.repeat(2000)
      const check = createPageCheck('u', 250, document, 2000)
      const duration = 8000
      let count = 0
      for (let time = 0; time < duration; time += 16) {
        const name = `u-n${count++}`
        const rule = `.${name}{color:red;}`
        style.sheet?.insertRule(rule, 0)
        const element = document.createElement('p')
        element.className = name
        document.body.appendChild(element)
        check([rule])
        await vi.advanceTimersByTimeAsync(16)
      }
      await vi.advanceTimersByTimeAsync(2000)
      // One scan of the whole page, then a few of what changed: never one for each burst.
      expect(scanned(0)).toBeUndefined()
      expect(scan.mock.calls.length).toBeLessThanOrEqual(1 + duration / 2000 + 1)
      expect(scan.mock.calls.length).toBeGreaterThan(1)
      for (let index = 1; index < scan.mock.calls.length; index++) {
        // About 125 new elements for each interval, and <html> and <body>.
        expect(scanned(index)?.length).toBeLessThan(200)
      }
      expect(warn).not.toHaveBeenCalled()
    }
  )
})

describe('the page check, after the first run', () => {
  /** A page with a rule for u-a and an element with it, already checked once. */
  async function checkedPage() {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const style = addStyle('.u-a{color:red;}')
    document.body.innerHTML = '<p id="old" class="u-a"></p><div id="box"><i id="inner"></i></div>'
    const check = createPageCheck('u', 100, document, 1000)
    check()
    await vi.advanceTimersByTimeAsync(100)
    expect(scanned(0)).toBeUndefined()
    return { warn, check, style }
  }

  it('looks at an element that was added, and what is under it, and not at the old ones', async () => {
    const { warn, check } = await checkedPage()
    const added = document.createElement('section')
    added.innerHTML = '<p data-testid="new" class="u-gone"></p>'
    document.body.appendChild(added)
    check()
    await vi.advanceTimersByTimeAsync(1000)
    const elements = scanned(1) ?? []
    expect(elements).toContain(added)
    expect(elements).toContain(added.firstElementChild)
    expect(elements).not.toContain(document.getElementById('old'))
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn).toHaveBeenCalledWith(
      `[u] p[new] has the class u-gone, which no rule names${MISSING}`
    )
  })

  it('looks at an element whose class changed, with what is under it', async () => {
    const { warn, check } = await checkedPage()
    const box = document.getElementById('box') as HTMLElement
    box.className = 'u-renamed'
    check()
    await vi.advanceTimersByTimeAsync(1000)
    const elements = scanned(1) ?? []
    expect(elements).toContain(box)
    expect(elements).toContain(document.getElementById('inner'))
    expect(warn).toHaveBeenCalledWith(
      `[u] div[box] has the class u-renamed, which no rule names${MISSING}`
    )
  })

  it('skips an element that left the page', async () => {
    const { check } = await checkedPage()
    const added = document.createElement('p')
    document.body.appendChild(added)
    await flush()
    added.remove()
    check()
    await vi.advanceTimersByTimeAsync(1000)
    expect(scanned(1)).not.toContain(added)
  })

  it('looks at the elements of a class whose rule was just written, and finds a variable they lack', async () => {
    const { warn, check, style } = await checkedPage()
    document.body.insertAdjacentHTML('beforeend', '<b id="late" class="u-late"></b>')
    check()
    await vi.advanceTimersByTimeAsync(1000)
    expect(warn).toHaveBeenCalledTimes(1)
    warn.mockClear()
    // The element is not new any more: only the rule that arrives brings it back into a look.
    style.sheet?.insertRule('.u-late{color:var(--u-x);}', 0)
    check(['.u-late{color:var(--u-x);}'])
    await vi.advanceTimersByTimeAsync(1000)
    expect(scanned(2)).toContain(document.getElementById('late'))
    expect(scanned(2)).not.toContain(document.getElementById('old'))
    expect(warn).toHaveBeenCalledWith('[u] b[late] has no value for --u-x, which .u-late uses')
  })

  it('always looks at html and body for a global rule', async () => {
    const { check } = await checkedPage()
    check([])
    await vi.advanceTimersByTimeAsync(1000)
    expect(scanned(1)).toEqual([document.documentElement, document.body])
  })

  it('goes on to scan the whole page where there is no MutationObserver', async () => {
    vi.stubGlobal('MutationObserver', undefined)
    addStyle('.u-a{color:red;}')
    document.body.innerHTML = '<p class="u-a"></p>'
    const check = createPageCheck('u', 100, document, 1000)
    check()
    await vi.advanceTimersByTimeAsync(100)
    check()
    await vi.advanceTimersByTimeAsync(1000)
    expect(scan.mock.calls.length).toBe(2)
    expect(scanned(0)).toBeUndefined()
    expect(scanned(1)).toBeUndefined()
  })
})

describe('the throttle of the page check', () => {
  it('starts a run at most once for each interval, however many calls come', async () => {
    addStyle('.u-a{color:red;}')
    const check = createPageCheck('u', 100, document, 1000)
    for (let time = 0; time < 5000; time += 10) {
      check()
      await vi.advanceTimersByTimeAsync(10)
    }
    await vi.advanceTimersByTimeAsync(1000)
    expect(scan.mock.calls.length).toBeLessThanOrEqual(6)
    expect(scan.mock.calls.length).toBeGreaterThanOrEqual(4)
  })

  it('runs the first time after the delay, not after the interval', async () => {
    addStyle('.u-a{color:red;}')
    const check = createPageCheck('u', 100, document, 100000)
    check()
    await vi.advanceTimersByTimeAsync(99)
    expect(scan).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(scan).toHaveBeenCalledTimes(1)
  })
})

describe('the slices of a run of the page check', () => {
  /** A `requestIdleCallback` that keeps what it is given, to be called with a deadline by hand. */
  function stubIdle() {
    const queue: ((deadline: object) => void)[] = []
    const options: unknown[] = []
    vi.stubGlobal('requestIdleCallback', (callback: (deadline: object) => void, given: unknown) => {
      queue.push(callback)
      options.push(given)
      return queue.length
    })
    /** Calls the next waiting callback with a deadline that has `left` for each time it is asked. */
    const run = (left: readonly number[], didTimeout = false) => {
      const callback = queue.shift() as (deadline: object) => void
      const remaining = [...left]
      callback({ didTimeout, timeRemaining: () => remaining.shift() ?? 0 })
    }
    return { queue, options, run }
  }

  function addMissing(count: number) {
    addStyle('.u-a{color:red;}')
    document.body.innerHTML = Array.from(
      { length: count },
      (_, i) => `<p class="u-m${i}"></p>`
    ).join('')
  }

  it('takes the elements in the time that each idle period leaves, and goes on in the next one', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const idle = stubIdle()
    addMissing(10)
    createPageCheck('u', 100, document, 1000)([])
    await vi.advanceTimersByTimeAsync(100)
    expect(idle.queue.length).toBe(1)
    expect(idle.options).toEqual([{ timeout: 1000 }])
    expect(warn).not.toHaveBeenCalled()
    // Time left after the first element and after the second, not after the third: three elements.
    // (Before the paragraphs come the two steps that read the rules, and html, head, the style element
    // and body, which have nothing to tell.)
    idle.run([5, 5, 5, 5, 5, 5, 5, 5, 5, 0])
    expect(warn).toHaveBeenCalledTimes(3)
    expect(idle.queue.length).toBe(1)
    // No time at all: nothing is started, and the run asks again; the slice after takes one element
    // whatever its deadline says, so that the run goes on.
    idle.run([])
    expect(warn).toHaveBeenCalledTimes(3)
    expect(idle.queue.length).toBe(1)
    idle.run([])
    expect(warn).toHaveBeenCalledTimes(4)
    idle.run(Array.from({ length: 20 }, () => 5))
    expect(warn).toHaveBeenCalledTimes(10)
    expect(idle.queue.length).toBe(0)
  })

  it('reads the rules over several slices, and never starts a unit of work when its time is out', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const idle = stubIdle()
    for (let sheet = 0; sheet < 3; sheet++) {
      addStyle(Array.from({ length: 450 }, (_, i) => `.u-r${sheet}-${i}{color:red;}`).join(''))
    }
    document.body.innerHTML = '<p class="u-r0-1"></p>'
    createPageCheck('u', 100, document, 1000)([])
    await vi.advanceTimersByTimeAsync(100)
    const next = vi.spyOn(scan.mock.results[0].value as Generator, 'next')
    // A deadline that is out at the start: nothing is read, and the run asks again.
    idle.run([])
    expect(next).not.toHaveBeenCalled()
    expect(idle.queue.length).toBe(1)
    // The slice after it takes one unit whatever the deadline says, so that the run goes on.
    idle.run([])
    expect(next).toHaveBeenCalledTimes(1)
    // A deadline with time for one unit: one unit is taken, not more.
    let slices = 0
    while (idle.queue.length > 0) {
      const before = next.mock.calls.length
      idle.run([5, 0])
      expect(next.mock.calls.length - before).toBe(1)
      slices++
    }
    // Three sheets of 450 rules: a step for each sheet and three for its rules, then the elements.
    expect(slices).toBeGreaterThan(12)
  })

  it('takes the budget of its own when the idle callback came for its timeout', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const idle = stubIdle()
    addMissing(10)
    let now = 0
    vi.spyOn(performance, 'now').mockImplementation(() => (now += 1))
    createPageCheck('u', 100, document, 1000)()
    await vi.advanceTimersByTimeAsync(100)
    // The deadline says no time; the budget of 8 ms, 1 ms for each look at the clock, takes a few elements.
    idle.run([], true)
    expect(warn.mock.calls.length).toBeGreaterThan(0)
    expect(warn.mock.calls.length).toBeLessThan(10)
    expect(idle.queue.length).toBe(1)
  })

  it('takes slices in timers where there is no idle callback', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    addMissing(10)
    let now = 0
    vi.spyOn(performance, 'now').mockImplementation(() => (now += 1))
    createPageCheck('u', 100, document, 1000)()
    await vi.advanceTimersByTimeAsync(100)
    const first = warn.mock.calls.length
    expect(first).toBeGreaterThan(0)
    expect(first).toBeLessThan(10)
    await vi.advanceTimersByTimeAsync(10)
    expect(warn).toHaveBeenCalledTimes(10)
  })

  it('says nothing of an element that left the page before its slice came', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const idle = stubIdle()
    addStyle('.u-theme-1{--u-x:red;}.u-a{color:var(--u-x);}')
    document.body.innerHTML = '<div class="u-theme-1"><p class="u-a"></p></div>'
    const check = createPageCheck('u', 100, document, 1000)
    check()
    await vi.advanceTimersByTimeAsync(100)
    idle.run(Array.from({ length: 20 }, () => 5))
    const added = document.createElement('section')
    added.innerHTML = '<p class="u-a"></p>'
    document.body.append(added)
    check()
    await vi.advanceTimersByTimeAsync(1000)
    added.remove()
    idle.run(Array.from({ length: 20 }, () => 5))
    expect(scan).toHaveBeenCalledTimes(2)
    expect(warn).not.toHaveBeenCalled()
  })

  it('asks again after a run that was called for while it went on', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const idle = stubIdle()
    addMissing(2)
    const check = createPageCheck('u', 100, document, 1000)
    check()
    await vi.advanceTimersByTimeAsync(100)
    idle.run([5, 0])
    // The run is not over: a call now waits for it, and is not lost.
    check()
    idle.run(Array.from({ length: 20 }, () => 5))
    expect(idle.queue.length).toBe(0)
    expect(scan).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1000)
    expect(scan).toHaveBeenCalledTimes(2)
  })
})
