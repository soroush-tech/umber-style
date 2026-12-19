import { assignInOrder, COVERS, dropCovered, dropCoveredKeys } from './shorthands'

describe('COVERS', () => {
  it('has the shorthands with their axes and logical forms', () => {
    expect([...COVERS.keys()].sort()).toEqual(
      [
        'borderBlockColor',
        'borderColor',
        'borderRadius',
        'borderWidth',
        'gap',
        'inset',
        'insetBlock',
        'insetInline',
        'margin',
        'marginBlock',
        'marginHorizontal',
        'marginInline',
        'marginVertical',
        'padding',
        'paddingBlock',
        'paddingHorizontal',
        'paddingInline',
        'paddingVertical',
      ].sort()
    )
  })

  it('has margin cover the axes and every side, and an axis cover its sides and logical forms', () => {
    const margin = COVERS.get('margin') as string[]
    expect(margin).toEqual(
      expect.arrayContaining([
        'marginLeft',
        'marginRight',
        'marginStart',
        'marginEnd',
        'marginTop',
        'marginBottom',
        'marginHorizontal',
        'marginVertical',
        'marginInline',
        'marginBlock',
        'marginInlineStart',
        'marginBlockEnd',
      ])
    )
    expect(COVERS.get('marginHorizontal')).toEqual(
      expect.arrayContaining(['marginLeft', 'marginRight', 'marginStart', 'marginEnd'])
    )
    expect(COVERS.get('paddingVertical')).toEqual(
      expect.arrayContaining(['paddingTop', 'paddingBottom', 'paddingBlockStart'])
    )
  })

  it('has inset, the border shorthands and gap cover their longhands', () => {
    expect(COVERS.get('inset')).toEqual(
      expect.arrayContaining(['top', 'left', 'start', 'end', 'insetInlineStart', 'insetBlock'])
    )
    expect(COVERS.get('borderWidth')).toEqual(
      expect.arrayContaining(['borderTopWidth', 'borderStartWidth', 'borderEndWidth'])
    )
    expect(COVERS.get('borderColor')).toEqual(
      expect.arrayContaining(['borderLeftColor', 'borderBlockStartColor', 'borderBlockColor'])
    )
    expect(COVERS.get('borderRadius')).toEqual(
      expect.arrayContaining([
        'borderTopLeftRadius',
        'borderBottomRightRadius',
        'borderTopStartRadius',
        'borderEndEndRadius',
      ])
    )
    expect(COVERS.get('gap')).toEqual(['rowGap', 'columnGap'])
  })

  it('leaves flex out, and never lets a key cover itself', () => {
    expect(COVERS.has('flex')).toBe(false)
    for (const [key, covered] of COVERS) expect(covered).not.toContain(key)
  })
})

describe('assignInOrder', () => {
  it('works as Object.assign when nothing is covered', () => {
    const target = { opacity: 1 }
    expect(assignInOrder(target, { width: 4, opacity: 0.5 })).toBe(target)
    expect(target).toEqual({ opacity: 0.5, width: 4 })
  })

  it('removes the keys a source key covers from the target', () => {
    expect(assignInOrder({ marginLeft: 8, padding: 1 }, { margin: 0 })).toEqual({
      padding: 1,
      margin: 0,
    })
  })

  it('keeps a longhand written after the shorthand', () => {
    expect(assignInOrder({ margin: 0 }, { marginLeft: 8 })).toEqual({ margin: 0, marginLeft: 8 })
  })

  it('writes a key that is written again at the end', () => {
    expect(Object.keys(assignInOrder({ a: 1, margin: 0, b: 2 }, { margin: 4 }))).toEqual([
      'a',
      'b',
      'margin',
    ])
  })

  it('reads the keys of the source in order', () => {
    expect(assignInOrder({}, { marginLeft: 8, margin: 0 })).toEqual({ margin: 0 })
    expect(assignInOrder({}, { margin: 0, marginLeft: 8 })).toEqual({ margin: 0, marginLeft: 8 })
  })
})

describe('dropCoveredKeys', () => {
  it('drops a key that a later key covers, in place', () => {
    const style = { marginLeft: 8, opacity: 1, margin: 0 }
    expect(dropCoveredKeys(style)).toBe(style)
    expect(style).toEqual({ opacity: 1, margin: 0 })
  })

  it('keeps a key that comes after the shorthand, and flex', () => {
    expect(dropCoveredKeys({ margin: 0, marginLeft: 8, flex: 1, flexGrow: 2 })).toEqual({
      margin: 0,
      marginLeft: 8,
      flex: 1,
      flexGrow: 2,
    })
  })

  it('works through a chain of shorthands', () => {
    expect(dropCoveredKeys({ marginLeft: 1, marginHorizontal: 2, margin: 3 })).toEqual({
      margin: 3,
    })
  })
})

describe('dropCovered', () => {
  it('returns the same list, with the same entries, when nothing conflicts', () => {
    const list = [{ margin: 0 }, { marginLeft: 8 }, { opacity: 1 }]
    expect(dropCovered(list)).toBe(list)
    expect(dropCovered([])).toEqual([])
  })

  it('copies an earlier entry without the keys a later entry covers, and keeps the others as they are', () => {
    const first = { marginLeft: 8, opacity: 1 }
    const second = { color: 'red' }
    const third = { margin: 0 }
    const list = [first, second, third]
    const result = dropCovered(list)
    expect(result).toEqual([{ opacity: 1 }, second, third])
    expect(result).not.toBe(list)
    expect(result[1]).toBe(second)
    expect(result[2]).toBe(third)
    expect(first).toEqual({ marginLeft: 8, opacity: 1 })
    expect(list[0]).toBe(first)
  })

  it('keeps a longhand after a shorthand', () => {
    const list = [{ margin: 0 }, { marginLeft: 8 }]
    expect(dropCovered(list)).toBe(list)
  })

  it('reads what a copied entry still covers, and not what it lost', () => {
    const result = dropCovered([{ marginLeft: 1 }, { marginHorizontal: 2 }, { margin: 3 }])
    expect(result).toEqual([{}, {}, { margin: 3 }])
  })

  it('leaves what is not a plain object as it is', () => {
    const entries = [7, null, undefined, 'x', [{ marginLeft: 1 }], { margin: 0 }]
    const list = dropCovered(entries)
    expect(list).toBe(entries)
    expect(dropCovered([7, { marginLeft: 1 }, { margin: 0 }])).toEqual([7, {}, { margin: 0 }])
  })
})
