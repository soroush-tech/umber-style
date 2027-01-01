import * as server from '@umber-style/server/cookie'
import * as entry from './cookie'

describe('@umber-style/next/cookie, outside server components', () => {
  it('gives the themeCookie of this package, which has no readThemeChoices', () => {
    expect(Object.keys(entry).sort()).toEqual(['readThemeChoices', 'themeCookie'])
    const plugin = entry.themeCookie()
    expect(plugin.name).toBe(server.themeCookie().name)
    expect(plugin.takeThemeChoice).toBeTypeOf('function')
    expect(plugin).not.toHaveProperty('readThemeChoices')
  })

  it('throws from readThemeChoices, and says where to call it', () => {
    expect(() => entry.readThemeChoices()).toThrow('call it in a server component')
  })
})
