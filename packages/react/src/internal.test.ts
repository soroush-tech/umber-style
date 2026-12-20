import * as internal from './internal'
import * as main from './index'

vi.mock('next/navigation', () => ({ useServerInsertedHTML: () => undefined }))

describe('the internal entry', () => {
  it('holds what the sibling packages need and shares no name with the main entry', () => {
    expect(Object.keys(internal).sort()).toEqual(['StyleRegistry'])
    const names = new Set(Object.keys(main))
    expect(Object.keys(internal).filter((name) => names.has(name))).toEqual([])
  })
})
