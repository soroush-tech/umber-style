import { createRegistration, findMissing, findRegistrations, toArguments } from './registration'

const button = {
  classes: ['a-1', 'a-2'],
  keyframes: ['fade'],
  variables: ['--x'],
  css: '',
  plan: '',
}
const card = { classes: ['a-2'], keyframes: [], variables: ['--x', '--y'], css: '', plan: '' }

describe('createRegistration and findRegistrations', () => {
  it('imports each CSS file and registers with a placeholder that is found again', () => {
    const exports = [
      { name: 'Button', cssId: 'v/Button.css', base: button },
      { name: 'Card', cssId: 'v/Card.css', base: card },
    ]
    const code = createRegistration(exports, 'v/runtime', 12)
    expect(code).toBe(`
import "v/Button.css";
import "v/Card.css";
import { registerCompiled as __umberRegister, withPlan as __umberPlan } from "v/runtime";
__umberRegister("__umber_compiled_12__");
`)
    const [{ start, end, index }] = findRegistrations(code)
    expect(index).toBe(12)
    expect(code.slice(start, end)).toBe('"__umber_compiled_12__"')
  })

  it('finds every placeholder of a chunk, in any quotes', () => {
    const code = "r('__umber_compiled_0__');r(`__umber_compiled_1__`);r('other')"
    expect(findRegistrations(code).map(({ index }) => index)).toEqual([0, 1])
  })
})

describe('toArguments', () => {
  it('gives the three lists, each name once', () => {
    expect(toArguments([button, card])).toBe('["a-1","a-2"],["fade"],["--x","--y"]')
    expect(toArguments([])).toBe('[],[],[]')
  })
})

describe('findMissing', () => {
  it('names the classes and animations that no rule is for', () => {
    const css = '@keyframes fade{0%{opacity:0}}.a-1:hover,.a-2{color:red}'
    expect(findMissing([button, card], css)).toEqual([])
    expect(findMissing([button, card], '.a-10{}.b .a-2>p{}@keyframes fade2{}')).toEqual([
      '.a-1',
      '@keyframes fade',
    ])
    expect(findMissing([card, card], '')).toEqual(['.a-2'])
  })
})
