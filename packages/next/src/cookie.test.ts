import * as server from '@umber-style/server/cookie'
import * as entry from './cookie'

describe('@umber-style/next/cookie, outside server components', () => {
  it('gives themeCookie of the server package', () => {
    expect(Object.keys(entry).sort()).toEqual(['readThemeChoices', 'themeCookie'])
    expect(entry.themeCookie).toBe(server.themeCookie)
  })

  it('throws from readThemeChoices, and says where to call it', () => {
    expect(() => entry.readThemeChoices()).toThrow('call it in a server component')
  })
})
