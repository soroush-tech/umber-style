import * as compiler from '@umber-style/compiler/runtime'
import * as runtime from './runtime'

describe('the run time entry', () => {
  it('gives compiled, leaveOut, registerCompiled and withPlan of the compiler', () => {
    const { compiled, leaveOut, registerCompiled, withPlan } = compiler
    expect({ ...runtime }).toEqual({ compiled, leaveOut, registerCompiled, withPlan })
  })
})
