import * as compiler from '@umber-style/compiler/runtime'
import * as runtime from './runtime'

describe('the run time entry', () => {
  it('gives compiled, registerLinked and withPlan of the compiler', () => {
    const { compiled, registerLinked, withPlan } = compiler
    expect({ ...runtime }).toEqual({ compiled, registerLinked, withPlan })
  })
})
