import { createRepeatWatch, REPEAT_LIMIT, REPEAT_SPAN } from './repeatedStyled'

const sheet = () => ({ color: 'red' })

describe('createRepeatWatch', () => {
  it('warns once, naming the component, at the limit within the span', () => {
    const warn = vi.fn()
    const time = 0
    const watch = createRepeatWatch(warn, () => time)
    for (let count = 1; count < REPEAT_LIMIT; count++) watch('box-root', [sheet])
    expect(warn).not.toHaveBeenCalled()
    watch('box-root', [sheet])
    watch('box-root', [sheet])
    expect(warn).toHaveBeenCalledTimes(2)
    expect(warn.mock.calls[0][1]).toContain('A styled component "box-root" was made 3 times')
    // The same key each time: the warner of the engine says it once.
    expect(warn.mock.calls[1][0]).toBe(warn.mock.calls[0][0])
  })

  it('counts the creations of the same component by the source of its functions, not their identity', () => {
    const warn = vi.fn()
    const watch = createRepeatWatch(warn, () => 0)
    for (let count = 0; count < REPEAT_LIMIT; count++) {
      watch('', [{ display: 'flex' }, ({ tone }: { tone: string }) => ({ color: tone })])
    }
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0][1]).toContain('A styled component with no label was made')
  })

  it('does not count components that differ in label or in styles', () => {
    const warn = vi.fn()
    const watch = createRepeatWatch(warn, () => 0)
    for (let count = 0; count < 10; count++) {
      watch(`label-${count}`, [sheet])
      watch('same', [{ width: count }])
    }
    expect(warn).not.toHaveBeenCalled()
  })

  it('forgets creations older than the span', () => {
    const warn = vi.fn()
    let time = 0
    const watch = createRepeatWatch(warn, () => time)
    for (let count = 0; count < 10; count++) {
      watch('slow', [sheet])
      time += REPEAT_SPAN
    }
    expect(warn).not.toHaveBeenCalled()
  })

  it('reads a style that has no JSON and one that cannot be written as it is', () => {
    const warn = vi.fn()
    const watch = createRepeatWatch(warn, () => 0)
    const cycle: Record<string, unknown> = {}
    cycle.self = cycle
    for (let count = 0; count < REPEAT_LIMIT; count++) watch('odd', [undefined, cycle])
    expect(warn).toHaveBeenCalledTimes(1)
  })

  it('works with the clock of the program by default', () => {
    const warn = vi.fn()
    const watch = createRepeatWatch(warn)
    for (let count = 0; count < REPEAT_LIMIT; count++) watch('clock', [sheet])
    expect(warn).toHaveBeenCalledTimes(1)
  })
})
