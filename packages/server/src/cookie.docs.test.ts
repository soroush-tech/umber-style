import { themeCookie } from './cookie'

describe('the example of cookie.docs.md', () => {
  it('gives configure the plugin', () => {
    const options: unknown[] = []
    const configure = (given: unknown) => options.push(given)
    configure({ plugins: [themeCookie()] })
    expect(options).toEqual([{ plugins: [expect.objectContaining({ name: 'theme-cookie' })] }])
  })
})
