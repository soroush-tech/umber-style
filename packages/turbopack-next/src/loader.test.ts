import loadCompiled from '@umber-style/compiler/loader'
import loader from './loader'

describe('the loader entry', () => {
  it('is the loader of the compiler as its default export, which is what a rule takes', () => {
    expect(loader).toBe(loadCompiled)
  })
})
