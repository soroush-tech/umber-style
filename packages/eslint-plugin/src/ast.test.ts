import { asObject, importedName, propertyName, unwrap } from './ast'

const object = { type: 'ObjectExpression' }
const wrap = (type: string, expression: unknown) => ({ type, expression })

describe('unwrap', () => {
  it.each([
    'TSAsExpression',
    'TSSatisfiesExpression',
    'TSNonNullExpression',
    'TSTypeAssertion',
    'ParenthesizedExpression',
  ])('takes %s off', (type) => {
    expect(unwrap(wrap(type, object) as never)).toBe(object)
  })

  it('takes several wrappers off, and leaves any other node', () => {
    expect(unwrap(wrap('TSAsExpression', wrap('TSNonNullExpression', object)) as never)).toBe(
      object
    )
    expect(unwrap(object as never)).toBe(object)
  })
})

describe('asObject', () => {
  it('is the object under its wrappers, and null for anything else', () => {
    expect(asObject(wrap('TSAsExpression', object) as never)).toBe(object)
    expect(asObject({ type: 'ArrayExpression' } as never)).toBeNull()
    expect(asObject(null)).toBeNull()
    expect(asObject(undefined)).toBeNull()
  })
})

describe('propertyName', () => {
  const property = (key: unknown, computed = false) => ({ key, computed }) as never
  it('reads an identifier, a literal and nothing else', () => {
    expect(propertyName(property({ type: 'Identifier', name: 'a' }))).toBe('a')
    expect(propertyName(property({ type: 'Literal', value: 'b' }))).toBe('b')
    expect(propertyName(property({ type: 'Literal', value: 3 }, true))).toBe('3')
    expect(propertyName(property({ type: 'Identifier', name: 'c' }, true))).toBeNull()
  })
})

describe('importedName', () => {
  it('is the name the package exports, written as a name or as a string', () => {
    expect(importedName({ imported: { type: 'Identifier', name: 'a' } } as never)).toBe('a')
    expect(importedName({ imported: { type: 'Literal', value: 'b' } } as never)).toBe('b')
  })
})
