import { parseSync } from 'vite'
import { findComponent } from './findComponent'
import { STYLED_ENTRIES } from './packageNames'

const IMPORT = `import { css, styled } from '@umber-style/react'\n`

/** The text of the value of the export `name` in `code`, its name there, and whether it is a call of the binding. */
function find(code: string, name = 'X') {
  const found = findComponent(parseSync('a.js', code).program, name, ['@umber-style/react'])
  return found && [found.local, code.slice(found.start, found.end), found.isStyledCall]
}

describe('findComponent', () => {
  it('finds a const, exported at once, later, under another name, or as the default', () => {
    const value = `styled('i')({ top: 0 })`
    const made = ['X', value, true]
    expect(find(`${IMPORT}export const A = 1, X = ${value}`)).toEqual(made)
    expect(find(`${IMPORT}const X = ${value}; export { X }`)).toEqual(made)
    expect(find(`${IMPORT}const X = ${value}; export { X as Y, X as 'a b' }`, 'Y')).toEqual(made)
    expect(find(`${IMPORT}const X = ${value}; export { X as Y, X as 'a b' }`, 'a b')).toEqual(made)
    expect(find(`${IMPORT}const X = ${value}; export default X`, 'default')).toEqual(made)
    expect(find(`${IMPORT}const X = ${value}; export { X as default }`, 'default')).toEqual(made)
    expect(find(`${IMPORT}export default ${value}`, 'default')).toEqual(['default', value, true])
  })

  it('finds none for what may have another value, or has it elsewhere', () => {
    expect(find(`${IMPORT}export let X = styled('i')({})`)).toBeUndefined()
    expect(find(`${IMPORT}let X = styled('i')({}); export { X }`)).toBeUndefined()
    expect(find(`${IMPORT}export const { X } = { X: styled('i')({}) }`)).toBeUndefined()
    expect(find(`export { X } from './other'`)).toBeUndefined()
  })

  it('knows the styled of the binding, by any name, from another function of that name', () => {
    const isStyledCall = (code: string) => find(code)?.[2]
    expect(isStyledCall(`${IMPORT}export const X = styled.i({ top: 0 })`)).toBe(true)
    expect(
      isStyledCall(`import { styled as s } from '@umber-style/react'\nexport const X = s('i')({})`)
    ).toBe(true)
    expect(isStyledCall(`${IMPORT}export const X = css(styled('i')({}))`)).toBe(false)
    expect(isStyledCall(`${IMPORT}export const X = styled.i\`top: 0\``)).toBe(false)
    expect(isStyledCall(`${IMPORT}export const X = (() => styled)()('i')({})`)).toBe(false)
    expect(isStyledCall(`import { styled } from './own'\nexport const X = styled('i')({})`)).toBe(
      false
    )
    expect(isStyledCall(`const styled = (tag) => tag;\nexport const X = styled('i')`)).toBe(false)
    expect(
      isStyledCall(
        `import styled, * as all from '@umber-style/react'\nexport const X = styled('i')`
      )
    ).toBe(false)
  })

  it('knows styled from every entry of the binding, and as the default export of one', () => {
    const entries = STYLED_ENTRIES['@umber-style/react']
    const isStyledCall = (specifiers: string, from: string) => {
      const code = `import ${specifiers} from '${from}'\nexport const X = styled('i')({})`
      return findComponent(parseSync('a.js', code).program, 'X', entries)?.isStyledCall
    }
    for (const entry of entries) {
      expect(isStyledCall('{ styled }', entry), entry).toBe(true)
      expect(isStyledCall('styled', entry), entry).toBe(entry === '@umber-style/styled')
    }
    expect(isStyledCall('{ default as styled }', '@umber-style/styled')).toBe(true)
    expect(isStyledCall('{ styled }', 'vue-umber')).toBe(false)
  })
})
