import { asIs, val } from './tokenMarks'
import {
  createMarkMemory,
  createTokenMemory,
  learnMark,
  learnMarks,
  readMark,
  readMarks,
} from './tokenMode'
import { createTokens } from './tokens'

describe('readMark', () => {
  it('gives the mode of a marked array or plain object, and nothing for anything else', () => {
    expect(readMark(asIs({ a: 1 }))).toBe('asIs')
    expect(readMark(val([1, 2]))).toBe('val')
    expect(readMark({ a: 1 })).toBeUndefined()
    expect(readMark(5)).toBeUndefined()
    expect(readMark(null)).toBeUndefined()
    class Box {}
    expect(readMark(asIs(new Box()))).toBeUndefined()
  })
})

describe('the marks of a memory as plain data', () => {
  it('gives the marked paths of a memory, with their modes', () => {
    const memory = createTokenMemory()
    learnMark(memory, ['breakpoints'], asIs({ md: 600 }))
    learnMark(memory, ['layers', 'modal'], val({ z: 1 }))
    expect(readMarks(memory)).toEqual({ breakpoints: 'asIs', 'layers.modal': 'val' })
  })

  it('learns the marks of another memory, the old mode names read as the new ones, and says whether it changed', () => {
    const memory = createTokenMemory()
    expect(learnMarks(memory, { breakpoints: 'raw', 'layers.modal': 'val' })).toBe(true)
    expect(readMarks(memory)).toEqual({ breakpoints: 'asIs', 'layers.modal': 'val' })
    expect(memory.parents.has('layers')).toBe(true)
    expect(learnMarks(memory, { breakpoints: 'asIs' })).toBe(false)
    expect(learnMarks(memory, { breakpoints: 'val' })).toBe(true)
    expect(readMarks(memory).breakpoints).toBe('val')
  })

  it('learns the root as the empty path', () => {
    const memory = createMarkMemory({ '': 'asIs' })
    expect(readMarks(memory)).toEqual({ '': 'asIs' })
  })

  it('makes a memory that a walk of plain data reads in place of the marks it lost', () => {
    const plain = { palette: { primary: '#0b57d0' }, settings: { depth: 3 } }
    const lost = createTokens(plain, { prefix: 'm' }).declare(plain)
    expect(Object.keys(lost)).toEqual(['--m-palette-primary', '--m-settings-depth'])
    const kept = createTokens(
      plain,
      { prefix: 'm' },
      undefined,
      createMarkMemory({ settings: 'asIs' })
    )
    expect(Object.keys(kept.declare(plain))).toEqual(['--m-palette-primary'])
    expect(readMarks(createMarkMemory())).toEqual({})
  })
})
