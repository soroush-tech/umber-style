import {
  createLazyStyled,
  readPlannedOptions,
  readStyledDefinition,
  withKnownPlan,
} from './lazyComponent'

const PLAN = { stamp: 's', leading: 'a' }

describe('withKnownPlan', () => {
  it('gives the plan to the definition of a stand-in, whose options then have it', () => {
    const definition = { tag: 'i', args: [] }
    const Card = createLazyStyled(() => () => null, definition)
    expect(readPlannedOptions({ name: 'Card' }, definition)).toEqual({ name: 'Card' })
    expect(readPlannedOptions(undefined, definition)).toBeUndefined()
    expect(withKnownPlan(Card, PLAN)).toBe(Card)
    expect(readStyledDefinition(Card)?.plan).toBe(PLAN)
    expect(readPlannedOptions({ name: 'Card' }, definition)).toEqual({
      name: 'Card',
      knownPlan: PLAN,
    })
  })

  it('leaves anything else as it is', () => {
    const other = () => null
    expect(withKnownPlan(other, PLAN)).toBe(other)
    expect(withKnownPlan(undefined, PLAN)).toBeUndefined()
    expect(readStyledDefinition(other)).toBeUndefined()
  })
})
