import { isEmStyle, mapEms, markEms, resolveEms, takesEm } from './em'

/** Marks `entries` and resolves them, keeping what was read against the base size. */
function resolve(entries: object[], inherited?: unknown, remBase = 16) {
  const onBase = vi.fn()
  markEms(entries)
  return { entries: resolveEms(entries, inherited, remBase, onBase), onBase }
}

describe('markEms', () => {
  it('marks a style with an em, written by em() or by hand, in a list at any depth', () => {
    const hand = { letterSpacing: ' -.5EM ' }
    const exponent = { width: '1e-7em' }
    const plain = { width: 4, color: 'red', height: '10%' }
    markEms([hand, [exponent, [plain, false, null]]])
    expect([isEmStyle(hand), isEmStyle(exponent), isEmStyle(plain)]).toEqual([true, true, false])
    expect(isEmStyle(undefined)).toBe(false)
  })

  it('finds one in an offset and in a list of transform, and only there', () => {
    const found = [
      { shadowOffset: { width: '1em', height: 0 } },
      { textShadowOffset: { width: 0, height: '1em' } },
      { textShadowOffset: '1em' },
      { transform: [{ scale: 2 }, { translateX: '1em' }] },
    ]
    const not = [
      { shadowOffset: { width: 1, height: 2 } },
      { shadowOffset: null },
      { transform: [{ translateX: 1 }, null] },
      { transform: 'translateX(1em)' },
      { boxShadow: '0 0 1em', opacity: '1em' },
    ]
    markEms([...found, ...not])
    expect(found.every(isEmStyle)).toBe(true)
    expect(not.some(isEmStyle)).toBe(false)
  })

  it('reads no key that takes no length, nor into an object under a key that takes a number', () => {
    const read = vi.fn(() => '1em')
    const value = Object.defineProperty({}, 'value', { get: read, enumerable: true })
    markEms([value, { left: value, color: value, shadowOffset: value }])
    expect(read).not.toHaveBeenCalled()
  })

  it('takes an em under a length, an offset and transform', () => {
    expect(['padding', 'fontSize', 'shadowOffset', 'transform'].every(takesEm)).toBe(true)
    expect(['opacity', 'color', 'boxShadow'].some(takesEm)).toBe(false)
  })
})

describe('mapEms', () => {
  it('leaves out what is read as nothing: the property, an offset whole, an item of transform', () => {
    const style = {
      padding: '1em',
      margin: 2,
      shadowOffset: { width: '1em', height: 2 },
      transform: [{ scale: 2 }, { translateX: '1em' }],
    }
    expect(mapEms(style, () => undefined)).toEqual({ margin: 2, transform: [{ scale: 2 }] })
    expect(style.padding).toBe('1em')
    expect(style.transform).toHaveLength(2)
  })
})

describe('resolveEms', () => {
  it("reads an em against the element's own fontSize, whatever the order of the keys and entries", () => {
    expect(resolve([{ letterSpacing: '-0.05em', fontSize: 20 }]).entries).toEqual([
      { letterSpacing: -1, fontSize: 20 },
    ])
    const split = resolve([{ padding: '0.5em' }, { fontSize: 10 }, { fontSize: 20 }], 40)
    expect(split.entries[0]).toEqual({ padding: 10 })
    expect(split.onBase).not.toHaveBeenCalled()
  })

  it('reads an em fontSize against the size above, and the others against what that gives', () => {
    const { entries, onBase } = resolve([{ fontSize: '1.5em', lineHeight: '2em' }], 20)
    expect(entries).toEqual([{ fontSize: 30, lineHeight: 60 }])
    expect(onBase).not.toHaveBeenCalled()
  })

  it('reads an em against the size above when the element has none, keeping the other styles', () => {
    const plain = { color: 'red' }
    const { entries } = resolve([plain, { marginTop: '2em' }], 12)
    expect(entries).toEqual([{ color: 'red' }, { marginTop: 24 }])
    expect(entries[0]).toBe(plain)
  })

  it('puts the sign of a negative em back after it is worked out, so both signs give one size', () => {
    const [made] = resolve([{ marginLeft: '-0.3333335em', marginRight: '0.3333335em' }], 3).entries
    const { marginLeft, marginRight } = made as Record<string, number>
    expect(marginLeft).toBe(-marginRight)
    expect(resolve([{ margin: '-0em' }], 3).entries).toEqual([{ margin: 0 }])
  })

  it('reads an offset and the lengths of transform', () => {
    const { entries } = resolve(
      [
        {
          shadowOffset: { width: '0.1em', height: '-0.2em' },
          textShadowOffset: { width: 1, height: '0.1em' },
          transform: [{ scale: 2 }, { translateX: '1em' }],
          fontSize: 10,
        },
      ],
      undefined
    )
    expect(entries).toEqual([
      {
        shadowOffset: { width: 1, height: -2 },
        textShadowOffset: { width: 1, height: 1 },
        transform: [{ scale: 2 }, { translateX: 10 }],
        fontSize: 10,
      },
    ])
  })

  it('takes the base size for a size that is missing, and names each value read against it', () => {
    const none = resolve([{ padding: '1em' }], '20', 10)
    expect(none.entries).toEqual([{ padding: 10 }])
    expect(none.onBase.mock.calls).toEqual([['padding', '1em']])
    // Its own fontSize is read against the base; what reads it has a size.
    const own = resolve([{ fontSize: '2em', padding: '1em' }])
    expect(own.entries).toEqual([{ fontSize: 32, padding: 32 }])
    expect(own.onBase.mock.calls).toEqual([['fontSize', '2em']])
  })
})
