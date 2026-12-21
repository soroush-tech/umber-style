import { createCache, createMemorySheet } from '../cache'
import { createEngine } from './createEngine'
import type { StyleInput } from '../types'

const theme = { palette: { primary: '#0000ff' } }

function setup(hasDevChecks: boolean) {
  const cache = createCache({ prefix: 'rp', sheet: createMemorySheet(), hasDevChecks })
  return createEngine(theme, { prefix: 'rp', cache, hasDevChecks })
}

/** What a render does when it calls styled() in its body: a new function with the same source, each time. */
function makeInRender(engine: ReturnType<typeof setup>) {
  const style = ({ tone }: { tone?: string }) => ({ color: tone })
  return engine.createStyler({ name: 'Inline' }, [style] as StyleInput[])
}

describe('a styled component made again and again', () => {
  it('is warned about once in development, naming the component', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const engine = setup(true)
    for (let render = 0; render < 6; render++) makeInRender(engine)
    expect(warn).toHaveBeenCalledTimes(1)
    expect(String(warn.mock.calls[0][0])).toContain('A styled component "inline-root" was made')
    warn.mockRestore()
  })

  it('is not warned about without the development checks', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const engine = setup(false)
    for (let render = 0; render < 6; render++) makeInRender(engine)
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })

  it('is not warned about when it is made once, and used many times', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const engine = setup(true)
    const styler = makeInRender(engine)
    for (let render = 0; render < 6; render++) styler.getClassName({ tone: 'red' })
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })
})
