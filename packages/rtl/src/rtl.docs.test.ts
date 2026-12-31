import { rtl } from './index'

describe('the example of rtl.docs.md', () => {
  it('gives a plugin with the switches in its name', () => {
    const options: unknown[] = []
    const configure = (given: unknown) => options.push(given)
    configure({ plugins: [rtl({ cursor: false, urls: true })] })
    expect(options).toEqual([
      { plugins: [expect.objectContaining({ name: 'rtl:cursor=false,urls=true' })] },
    ])
  })
})
