// @vitest-environment node
import { readThemeChoices, themeCookie } from './cookie'

// The set-up module of an app is loaded by its server too.
describe('cookie on a server', () => {
  it('loads and makes a plugin with no document, which does nothing', () => {
    expect(typeof document).toBe('undefined')
    expect(() => themeCookie().takeThemeChoice?.('umber-theme', 'dark')).not.toThrow()
    expect(readThemeChoices('umber.umber-theme=dark')).toEqual({ 'umber-theme': 'dark' })
  })
})
