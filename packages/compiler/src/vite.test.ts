import { createUmber } from './vite'

describe('createUmber', () => {
  it('names the plugin after its binding', () => {
    expect(createUmber('react').name).toBe('umber-style:react')
    expect(createUmber('vue').name).toBe('umber-style:vue')
  })
})
