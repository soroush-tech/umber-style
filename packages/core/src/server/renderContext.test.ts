import { readRenderedRoots, recordRenderedRoot } from './renderContext'

describe('the roots of a render context', () => {
  it('reads none from a context that recorded none', () => {
    expect([...readRenderedRoots({})]).toEqual([])
  })

  it('keeps each id once, in a symbol key that no string key can clash with', () => {
    const context: Record<string, unknown> = { a: 1 }
    recordRenderedRoot(context, 'u-root-1')
    recordRenderedRoot(context, 'u-root-2')
    recordRenderedRoot(context, 'u-root-1')
    expect([...readRenderedRoots(context)]).toEqual(['u-root-1', 'u-root-2'])
    expect(Object.keys(context)).toEqual(['a'])
    expect(JSON.stringify(context)).toBe('{"a":1}')
  })

  it('is the same key for another copy of the package', () => {
    const context = {}
    recordRenderedRoot(context, 'u-root-1')
    const key = Symbol.for('umber-style.rendered-roots')
    expect([...(context as Record<symbol, Set<string>>)[key]]).toEqual(['u-root-1'])
  })
})
