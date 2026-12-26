import * as compiler from '@umber-style/compiler/runtime'
import * as runtime from './runtime'

describe('the run time entry', () => {
  it('gives compiled, registerCompiled and withPlan of the compiler', () => {
    const { compiled, registerCompiled, withPlan } = compiler
    expect({ ...runtime }).toEqual({ compiled, registerCompiled, withPlan })
  })
})
