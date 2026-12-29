import { createBaseExtractor, createPlanStamp, createRegistration } from './index'

vi.mock('vite', () => {
  throw new Error('the entry reached vite')
})

describe('the entry that needs no build tool', () => {
  it('loads with no vite', () => {
    for (const made of [createBaseExtractor, createPlanStamp, createRegistration]) {
      expect(made).toBeTypeOf('function')
    }
  })
})
