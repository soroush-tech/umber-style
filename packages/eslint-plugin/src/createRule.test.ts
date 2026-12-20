import { DOCS_URL, createRule } from './createRule'

describe('createRule', () => {
  const create = () => ({})

  it('keeps the meta and the create of the definition and adds the link to its section of the docs', () => {
    const rule = createRule({
      name: 'some-rule',
      meta: { type: 'problem', docs: { description: 'Says something' }, schema: [] },
      create,
    })
    expect(rule.create).toBe(create)
    expect(rule.meta).toEqual({
      type: 'problem',
      docs: { description: 'Says something', url: `${DOCS_URL}#some-rule` },
      schema: [],
    })
  })

  it('gives a rule with no docs the link alone', () => {
    const rule = createRule({ name: 'other-rule', meta: { type: 'suggestion' }, create })
    expect(rule.meta?.docs).toEqual({ url: `${DOCS_URL}#other-rule` })
  })
})
