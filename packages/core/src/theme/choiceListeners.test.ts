import { setChoiceTakers, tellChoice } from './choiceListeners'

describe('the takers of theme choices', () => {
  afterEach(() => {
    setChoiceTakers(undefined)
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
  })

  it('does nothing with no plugins, or with plugins that take no choice', () => {
    expect(() => tellChoice('key', 'dark')).not.toThrow()
    setChoiceTakers([{ name: 'other' }])
    expect(() => tellChoice('key', 'dark')).not.toThrow()
  })

  it('tells each taker the storage key and the name, with the taker as this', () => {
    const calls: unknown[] = []
    const taker = {
      name: 'first',
      takeThemeChoice(storageKey: string, name: string | undefined) {
        calls.push([this.name, storageKey, name])
      },
    }
    const second = { name: 'second', takeThemeChoice: vi.fn() }
    setChoiceTakers([taker, { name: 'none' }, second])
    tellChoice('umber-theme', 'dark')
    tellChoice('umber-theme', undefined)
    expect(calls).toEqual([
      ['first', 'umber-theme', 'dark'],
      ['first', 'umber-theme', undefined],
    ])
    expect(second.takeThemeChoice.mock.calls).toEqual([
      ['umber-theme', 'dark'],
      ['umber-theme', undefined],
    ])
  })

  it('replaces the takers that were there', () => {
    const first = vi.fn()
    const second = vi.fn()
    setChoiceTakers([{ name: 'a', takeThemeChoice: first }])
    setChoiceTakers([{ name: 'b', takeThemeChoice: second }])
    tellChoice('key', 'dark')
    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledOnce()
  })

  it.each([
    ['development', 1],
    ['production', 0],
  ])('goes on after a taker that throws, and warns in %s %i time(s)', (mode, warnings) => {
    vi.stubEnv('NODE_ENV', mode)
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const error = new Error('broken')
    const next = vi.fn()
    setChoiceTakers([
      {
        name: 'broken',
        takeThemeChoice: () => {
          throw error
        },
      },
      { name: 'next', takeThemeChoice: next },
    ])
    expect(() => tellChoice('key', 'dark')).not.toThrow()
    expect(next).toHaveBeenCalledWith('key', 'dark')
    expect(warn).toHaveBeenCalledTimes(warnings)
    if (warnings === 1) {
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('"broken"'), error)
    }
  })

  it('is one list for every copy of the core', async () => {
    const take = vi.fn()
    setChoiceTakers([{ name: 'a', takeThemeChoice: take }])
    vi.resetModules()
    const copy = await import('./choiceListeners')
    copy.tellChoice('key', 'dark')
    expect(take).toHaveBeenCalledWith('key', 'dark')
  })
})
