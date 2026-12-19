import * as internal from './internal'
import * as main from './index'

describe('the internal entry', () => {
  it('holds what the sibling packages need and shares no name with the main entry', () => {
    expect(Object.keys(internal).sort()).toEqual([
      'bindServerEngine',
      'createRegistryStore',
      'getRegistryContext',
      'markRegistryRendered',
      'renderRegistered',
      'watchCache',
    ])
    const names = new Set(Object.keys(main))
    expect(Object.keys(internal).filter((name) => names.has(name))).toEqual([])
  })
})
