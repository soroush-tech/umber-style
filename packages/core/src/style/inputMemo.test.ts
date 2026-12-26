import { describe, expect, it, vi } from 'vitest'
import { createInputMemo, type InputMemo, type InputMemoOptions } from './inputMemo'

/** The result of one call: the style function's calls are counted, so a test sees which calls the memo skipped. */
function setup(
  read: (argument: Record<string, unknown>) => unknown,
  options?: InputMemoOptions<unknown>
) {
  const memo: InputMemo<unknown> = createInputMemo(options)
  const calls = vi.fn()
  /** What a component does for one render: the memo first, then the function over the watched argument. */
  const render = (props: Record<string, unknown>, theme: object = THEME) => {
    const known = memo.recall(props, theme)
    if (known !== undefined) return known
    return memo.record(props, theme, (watch) => {
      calls()
      return read(watch({ ...props, theme }))
    })
  }
  return { render, calls }
}

const THEME = { name: 'light' }
const DARK = { name: 'dark' }

describe('createInputMemo', () => {
  it('calls the function once for the same input', () => {
    const { render, calls } = setup((props) => `tone-${props.tone}`)
    expect(render({ tone: 1 })).toBe('tone-1')
    expect(render({ tone: 1, other: {} })).toBe('tone-1')
    expect(calls).toHaveBeenCalledTimes(1)
  })

  it('calls the function again when a prop it read changes', () => {
    const { render, calls } = setup((props) => `tone-${props.tone}`)
    render({ tone: 1 })
    expect(render({ tone: 2 })).toBe('tone-2')
    expect(calls).toHaveBeenCalledTimes(2)
  })

  it('does not call the function again when a prop it did not read changes', () => {
    const { render, calls } = setup((props) => `tone-${props.tone}`)
    render({ tone: 1, label: 'a' })
    expect(render({ tone: 1, label: 'b' })).toBe('tone-1')
    expect(calls).toHaveBeenCalledTimes(1)
  })

  it('remembers a prop that was not there as undefined', () => {
    const { render, calls } = setup((props) => `tone-${String(props.tone)}`)
    render({})
    render({ tone: undefined })
    expect(calls).toHaveBeenCalledTimes(1)
    render({ tone: 1 })
    expect(calls).toHaveBeenCalledTimes(2)
  })

  it('reads a prop twice as one read', () => {
    const { render, calls } = setup((props) => `${props.tone}${props.tone}`)
    render({ tone: 1 })
    render({ tone: 1 })
    expect(calls).toHaveBeenCalledTimes(1)
  })

  it('tells the themes apart by identity, and finds the first again', () => {
    const { render, calls } = setup((props) => (props.theme as { name: string }).name)
    expect(render({}, THEME)).toBe('light')
    expect(render({}, DARK)).toBe('dark')
    expect(render({}, THEME)).toBe('light')
    expect(calls).toHaveBeenCalledTimes(2)
  })

  it('keeps variants side by side within the limit and drops the oldest beyond it', () => {
    const { render, calls } = setup((props) => `tone-${props.tone}`, { limit: 2 })
    render({ tone: 1 })
    render({ tone: 2 })
    render({ tone: 1 })
    render({ tone: 2 })
    expect(calls).toHaveBeenCalledTimes(2)
    render({ tone: 3 })
    expect(calls).toHaveBeenCalledTimes(3)
    // 1 was used least recently, so 3 took its place; 2 is still there.
    render({ tone: 2 })
    expect(calls).toHaveBeenCalledTimes(3)
    render({ tone: 1 })
    expect(calls).toHaveBeenCalledTimes(4)
  })

  it.each([
    { order: [1, 2, 3], leaving: 1 },
    { order: [3, 2, 1], leaving: 3 },
    { order: [2, 3, 1], leaving: 2 },
    { order: [2, 1, 1, 3, 2], leaving: 1 },
  ])('drops the variant used least recently after hits in the order $order', (scenario) => {
    const { order, leaving } = scenario
    const { render, calls } = setup((props) => `tone-${props.tone}`, { limit: 3 })
    for (const tone of [1, 2, 3]) render({ tone })
    for (const tone of order) render({ tone })
    render({ tone: 4 })
    expect(calls).toHaveBeenCalledTimes(4)
    for (const tone of [1, 2, 3, 4]) if (tone !== leaving) render({ tone })
    expect(calls).toHaveBeenCalledTimes(4)
    render({ tone: leaving })
    expect(calls).toHaveBeenCalledTimes(5)
  })

  it('keeps a variant that is hit between new ones, however many come', () => {
    const { render, calls } = setup((props) => `tone-${props.tone}`, { limit: 2 })
    render({ tone: 0 })
    for (let tone = 1; tone <= 5; tone++) {
      render({ tone })
      render({ tone: 0 })
    }
    expect(calls).toHaveBeenCalledTimes(6)
  })

  it('keeps eight variants by default', () => {
    const { render, calls } = setup((props) => `tone-${props.tone}`)
    for (let tone = 0; tone < 8; tone++) render({ tone })
    for (let tone = 0; tone < 8; tone++) render({ tone })
    expect(calls).toHaveBeenCalledTimes(8)
    render({ tone: 8 })
    render({ tone: 0 })
    expect(calls).toHaveBeenCalledTimes(10)
  })

  it.each([
    ['a spread', (props: Record<string, unknown>) => ({ ...props }).tone],
    ['Object.keys', (props: Record<string, unknown>) => Object.keys(props).length],
    ['in', (props: Record<string, unknown>) => 'tone' in props],
    [
      'a descriptor',
      (props: Record<string, unknown>) => Object.getOwnPropertyDescriptor(props, 'tone')?.value,
    ],
  ])('never remembers a call that reads the props as a whole: %s', (_name, read) => {
    const { render, calls } = setup(read)
    render({ tone: 1 })
    render({ tone: 1 })
    expect(calls).toHaveBeenCalledTimes(2)
  })

  it.each([
    ['an object', { tone: {} }],
    ['an array', { tone: [] }],
    ['a function', { tone: () => 1 }],
  ])('never remembers a call that read %s', (_name, props) => {
    const { render, calls } = setup((argument) => argument.tone)
    render(props)
    render(props)
    expect(calls).toHaveBeenCalledTimes(2)
  })

  it('remembers a call that read null and symbols', () => {
    const key = Symbol('key')
    const { render, calls } = setup((argument) => [argument.tone, argument[key as never]])
    render({ tone: null, [key]: 1 })
    render({ tone: null, [key]: 1 })
    expect(calls).toHaveBeenCalledTimes(1)
  })

  it('remembers nothing when the function throws', () => {
    let isFailing = true
    const { render, calls } = setup(() => {
      if (isFailing) throw new Error('no')
      return 'ok'
    })
    expect(() => render({})).toThrow('no')
    isFailing = false
    expect(render({})).toBe('ok')
    expect(render({})).toBe('ok')
    expect(calls).toHaveBeenCalledTimes(2)
  })

  it('answers the input of the last call again, after as many variants as it keeps', () => {
    const { render, calls } = setup((props) => `tone-${props.tone}`)
    for (let tone = 0; tone < 8; tone++) render({ tone })
    expect(render({ tone: 7 })).toBe('tone-7')
    expect(render({ tone: 7 })).toBe('tone-7')
    expect(calls).toHaveBeenCalledTimes(8)
  })

  it('does not answer with the entry used last once it has left for a new one', () => {
    const { render, calls } = setup((props) => `tone-${props.tone}`, { limit: 1 })
    render({ tone: 1 })
    render({ tone: 2 })
    expect(render({ tone: 1 })).toBe('tone-1')
    expect(calls).toHaveBeenCalledTimes(3)
  })

  it('drops only the entry whose result does not stand, when it was the one used last', () => {
    let fallen = ''
    const { render, calls } = setup((props) => `tone-${props.tone}`, {
      isValid: (result) => result !== fallen,
    })
    render({ tone: 1 })
    render({ tone: 2 })
    render({ tone: 1 })
    fallen = 'tone-1'
    render({ tone: 1 })
    expect(calls).toHaveBeenCalledTimes(3)
    fallen = ''
    render({ tone: 2 })
    render({ tone: 1 })
    expect(calls).toHaveBeenCalledTimes(3)
  })

  it('asks whether a remembered result still stands', () => {
    let isStanding = true
    const isValid = vi.fn(() => isStanding)
    const { render, calls } = setup((props) => `tone-${props.tone}`, { isValid })
    render({ tone: 1 })
    render({ tone: 1 })
    expect(isValid).toHaveBeenCalledWith('tone-1')
    expect(calls).toHaveBeenCalledTimes(1)
    isStanding = false
    render({ tone: 1 })
    expect(calls).toHaveBeenCalledTimes(2)
    // The one made again is remembered in the place of the one that did not stand.
    isStanding = true
    render({ tone: 1 })
    expect(calls).toHaveBeenCalledTimes(2)
  })

  describe('after several calls in a row that nothing kept answered', () => {
    /** Renders `count` inputs that were not seen, from `tone` on. */
    const renderNew = (render: ReturnType<typeof setup>['render'], count: number, tone: number) => {
      for (let index = 0; index < count; index++) render({ tone: tone + index })
    }

    it('forgets the entry used last when it stops', () => {
      const { render, calls } = setup((props) => `tone-${props.tone}`)
      renderNew(render, 16, 0)
      // The fifteenth was kept, and was the one used last until the memo stopped.
      render({ tone: 14 })
      expect(calls).toHaveBeenCalledTimes(17)
    })

    it('stops keeping results, at twice the limit', () => {
      const { render, calls } = setup((props) => `tone-${props.tone}`)
      renderNew(render, 16, 0)
      // The last of them was not kept, nor is anything kept before or after.
      expect(render({ tone: 15 })).toBe('tone-15')
      expect(render({ tone: 15 })).toBe('tone-15')
      expect(render({ tone: 14 })).toBe('tone-14')
      expect(calls).toHaveBeenCalledTimes(19)
    })

    it('gives the argument of the functions unwrapped once stopped', () => {
      const memo = createInputMemo<boolean>({ limit: 1 })
      const argument = { tone: 1 }
      const isUnwrapped = () => memo.record({}, THEME, (watch) => watch(argument) === argument)
      expect([isUnwrapped(), isUnwrapped(), isUnwrapped()]).toEqual([false, false, true])
    })

    it('counts again from nothing after a hit', () => {
      const { render, calls } = setup((props) => `tone-${props.tone}`)
      renderNew(render, 15, 0)
      render({ tone: 14 })
      renderNew(render, 15, 15)
      render({ tone: 29 })
      render({ tone: 29 })
      expect(calls).toHaveBeenCalledTimes(30)
    })

    it('counts the calls it could not keep', () => {
      const { render, calls } = setup((props) => String(props.tone), { limit: 1 })
      render({ tone: {} })
      render({ tone: {} })
      render({ tone: 1 })
      render({ tone: 1 })
      expect(calls).toHaveBeenCalledTimes(4)
    })

    it('counts an input that repeats in development as a hit, so it goes on comparing', () => {
      const onStale = vi.fn()
      let outside = 'a'
      const { render } = setup((props) => `${props.tone}${outside}`, { onStale, limit: 1 })
      render({ tone: 1 })
      render({ tone: 1 })
      render({ tone: 1 })
      outside = 'b'
      render({ tone: 1 })
      expect(onStale).toHaveBeenCalledTimes(1)
    })
  })

  describe('in development', () => {
    it('never returns a hit, and says nothing while what the function gives stays the same', () => {
      const onStale = vi.fn()
      const { render, calls } = setup((props) => `tone-${props.tone}`, { onStale })
      render({ tone: 1 })
      render({ tone: 1 })
      render({ tone: 1 })
      expect(calls).toHaveBeenCalledTimes(3)
      expect(onStale).not.toHaveBeenCalled()
    })

    it('says so when the function gave something else for the same input', () => {
      const onStale = vi.fn()
      let outside = 'a'
      const { render } = setup((props) => `${props.tone}${outside}`, { onStale })
      render({ tone: 1 })
      outside = 'b'
      expect(render({ tone: 1 })).toBe('1b')
      expect(onStale).toHaveBeenCalledTimes(1)
      // The new result replaced the old one, so the memo keeps one entry for the input.
      render({ tone: 1 })
      expect(onStale).toHaveBeenCalledTimes(1)
    })

    it('says so once, with the names of the props that call read', () => {
      const onStale = vi.fn()
      let outside = 'a'
      const mark = Symbol('mark')
      const { render } = setup(
        (props) => `${props.tone}${props.size}${String(props[mark as never])}${outside}`,
        { onStale }
      )
      const props = { tone: 1, size: 2, [mark]: 3, unread: 4 }
      for (const next of ['b', 'c', 'd']) {
        render(props)
        outside = next
      }
      render({ ...props, tone: 5 })
      outside = 'e'
      render({ ...props, tone: 5 })
      expect(onStale.mock.calls).toEqual([['tone, size, Symbol(mark)']])
    })

    it('says none for a function that read no prop', () => {
      const onStale = vi.fn()
      let outside = 'a'
      const { render } = setup(() => outside, { onStale })
      render({ tone: 1 })
      outside = 'b'
      render({ tone: 1 })
      expect(onStale.mock.calls).toEqual([['none']])
    })

    it('compares with the function it is given', () => {
      const onStale = vi.fn()
      const isSame = vi.fn(() => true)
      const { render } = setup((props) => ({ tone: props.tone }), { onStale, isSame })
      render({ tone: 1 })
      render({ tone: 1 })
      expect(isSame).toHaveBeenCalledTimes(1)
      expect(onStale).not.toHaveBeenCalled()
    })
  })
})
