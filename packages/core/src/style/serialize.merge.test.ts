import { mergeStyles, type StyleObject } from './mergeStyles'

describe('mergeStyles: the order of the keys', () => {
  it('moves a key written again to the end, each time it is written', () => {
    const merged = mergeStyles([{ a: 1, b: 2, c: 3 }, { a: 4 }, { b: 5 }, { a: 6 }])
    expect(Object.entries(merged)).toEqual([
      ['c', 3],
      ['b', 5],
      ['a', 6],
    ])
  })

  it('keeps a nested style merged again where it first was, with its keys in their merged order', () => {
    const merged = mergeStyles([{ '&:hover': { x: 1, y: 2 }, z: 1 }, { '&:hover': { x: 3 } }])
    expect(Object.keys(merged)).toEqual(['&:hover', 'z'])
    expect(Object.entries(merged['&:hover'] as object)).toEqual([
      ['y', 2],
      ['x', 3],
    ])
  })

  it('keeps the first place of a media block written again, so a narrow one stays before a wide one', () => {
    const merged = mergeStyles([
      { '@media (min-width: 600px)': { gap: 8 } },
      { '@media (min-width: 900px)': { gap: 16 } },
      { '@media (min-width: 600px)': { flexDirection: 'column' } },
    ])
    expect(Object.keys(merged)).toEqual(['@media (min-width: 600px)', '@media (min-width: 900px)'])
    expect(merged['@media (min-width: 600px)']).toEqual({ gap: 8, flexDirection: 'column' })
  })

  it.each([
    '@supports (display: grid)',
    '@container card (min-width: 400px)',
    '@layer base',
    '& > *',
    ':hover',
    '@state pressed',
  ])('keeps the first place of the block %s written again', (key) => {
    const merged = mergeStyles([{ [key]: { a: 1 } }, { other: { b: 1 } }, { [key]: { c: 2 } }])
    expect(Object.keys(merged)).toEqual([key, 'other'])
    expect(merged[key]).toEqual({ a: 1, c: 2 })
  })

  it('applies the rule inside a block that is nested in another block', () => {
    const merged = mergeStyles([
      { '@media (min-width: 600px)': { '&:hover': { a: 1 }, '&:focus': { b: 1 }, c: 1 } },
      { '@media (min-width: 600px)': { '&:hover': { d: 2 }, c: 2 } },
    ])
    const inner = merged['@media (min-width: 600px)'] as StyleObject
    expect(Object.keys(inner)).toEqual(['&:hover', '&:focus', 'c'])
    expect(inner['&:hover']).toEqual({ a: 1, d: 2 })
  })

  it('still moves a declaration to the end, and a value that replaces a block moves to the end too', () => {
    const merged = mergeStyles([
      { padding: 1, paddingTop: 2, '@media print': { a: 1 } },
      { padding: 3 },
      { '@media print': 'x' },
    ])
    expect(Object.entries(merged)).toEqual([
      ['paddingTop', 2],
      ['padding', 3],
      ['@media print', 'x'],
    ])
  })

  it('keeps the first place of a block written in the web part', () => {
    const merged = mergeStyles([{ '&:hover': { a: 1 }, z: 1, web: { '&:hover': { b: 2 } } }])
    expect(Object.keys(merged)).toEqual(['&:hover', 'z'])
    expect(merged['&:hover']).toEqual({ a: 1, b: 2 })
  })

  it('moves a label joined with a later one to the end', () => {
    const merged = mergeStyles([{ label: 'Box', color: 'red' }, { label: 'Inner' }])
    expect(Object.entries(merged)).toEqual([
      ['color', 'red'],
      ['label', 'Box-Inner'],
    ])
  })

  it('moves nothing for a value that declares nothing, and moves a key written after it', () => {
    const styles: StyleObject[] = [{ a: 1, b: 2 }, { a: undefined, b: false }, { b: null }]
    expect(Object.keys(mergeStyles(styles))).toEqual(['a', 'b'])
    expect(Object.keys(mergeStyles([...styles, { a: 3 }]))).toEqual(['b', 'a'])
  })

  it('keeps the keys of integers first, in their order, as every object does', () => {
    const merged = mergeStyles([
      { b: 1, 2: 'x', 1: 'y' },
      { b: 2, 1: 'z' },
    ])
    expect(Object.entries(merged)).toEqual([
      ['1', 'z'],
      ['2', 'x'],
      ['b', 2],
    ])
  })
})
