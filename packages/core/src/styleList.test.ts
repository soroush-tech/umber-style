import { createLabel, createStyleList, labelStyles } from './styleList'

describe('createLabel', () => {
  it('is the label given, else the name and slot in kebab-case, else nothing', () => {
    expect(createLabel({ label: 'mine', name: 'Card' })).toBe('mine')
    expect(createLabel({ name: 'ButtonBase' })).toBe('button-base-root')
    expect(createLabel({ name: 'ButtonBase', slot: 'Label2' })).toBe('button-base-label2')
    expect(createLabel({})).toBe('')
  })
})

describe('createStyleList', () => {
  it('puts the inherited styles, the registered own label and the styles in that order', () => {
    const list = createStyleList({ name: 'Card' }, [{ margin: 0 }], [{ color: 'red' }])
    expect(list).toEqual([{ color: 'red' }, { label: 'card-root' }, { margin: 0 }])
    expect(labelStyles.has(list[1] as object)).toBe(true)
    expect(labelStyles.has(list[0] as object)).toBe(false)
  })

  it('adds nothing without a name or a label', () => {
    expect(createStyleList({}, [{ margin: 0 }])).toEqual([{ margin: 0 }])
  })
})
