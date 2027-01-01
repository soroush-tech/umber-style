import { themeAttributes, themeScript } from '@umber-style/core'
import { setPageChoiceSource, toChoiceKey } from '@umber-style/core/internal'
import * as server from '@umber-style/server/cookie'
import { RequestCookies, ResponseCookies } from 'next/dist/server/web/spec-extension/cookies'
import * as entry from './cookie.server'

// The stores are the classes of Next.js, so the values are decoded and written as in an app.
const request = vi.hoisted(() => ({ store: undefined as unknown }))
vi.mock('next/headers', () => ({ cookies: () => Promise.resolve(request.store) }))
// `cache` of React gives one value for a request of server components; here one for each `newRequest`.
const requestCache = vi.hoisted(() => ({ value: undefined as unknown }))
vi.mock('react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react')>()),
  cache:
    <T>(create: () => T) =>
    () =>
      (requestCache.value ??= create()) as T,
}))

const newRequest = () => {
  requestCache.value = undefined
}

/** Reads the choices of a request with this `Cookie` header, as Next.js would. */
function readFrom(header: string) {
  request.store = new RequestCookies(new Headers({ cookie: header }))
  return entry.readThemeChoices()
}

/** The default storage key, a nested one, and one with characters that a cookie name does not take. */
const STORAGE_KEYS = ['umber-theme', 'umber-theme:panel', "a b!'()*;=,%\u00e9"]

afterEach(() => {
  newRequest()
  setPageChoiceSource(undefined)
  for (const key of STORAGE_KEYS) server.themeCookie().takeThemeChoice?.(key, undefined)
})

describe('@umber-style/next/cookie, in server components', () => {
  it('gives the themeCookie of this package, which has no readThemeChoices', () => {
    expect(Object.keys(entry).sort()).toEqual(['readThemeChoices', 'themeCookie'])
    const plugin = entry.themeCookie()
    expect(plugin.name).toBe(server.themeCookie().name)
    expect(plugin.takeThemeChoice).toBeTypeOf('function')
    expect(plugin).not.toHaveProperty('readThemeChoices')
  })

  it('reads the cookies that themeCookie writes as the reader of the header does', async () => {
    for (const key of STORAGE_KEYS) server.themeCookie().takeThemeChoice?.(key, 'dark')
    const header = document.cookie
    const choices = await readFrom(header)
    expect(choices).toEqual(server.readThemeChoices(header))
    expect(Object.keys(choices)).toEqual(STORAGE_KEYS.map(toChoiceKey))
    expect(Object.values(choices)).toEqual(['dark', 'dark', 'dark'])
  })

  it('adds no choice from a value that decodes to another pair', async () => {
    await expect(readFrom('other=1%3B%20umber.umber-theme%3Ddark')).resolves.toEqual({})
    await expect(readFrom('umber.a=light%3B%20umber.b%3Ddark')).resolves.toEqual({})
  })

  it('gives no choices for a request with no cookie', async () => {
    await expect(readFrom('')).resolves.toEqual({})
  })

  it('reads the store of a server action, whose text has the attributes of each cookie', async () => {
    const store = new ResponseCookies(new Headers())
    store.set('umber.umber-theme%3Apanel', 'light')
    store.set('session', 'abc')
    request.store = store
    await expect(entry.readThemeChoices()).resolves.toEqual({ 'umber-theme%3Apanel': 'light' })
  })
})

describe('themeAttributes and themeScript of a server component', () => {
  const options = { names: ['light', 'dark'], defaultTheme: 'light' }
  const read = () => ({ attributes: themeAttributes(options), script: themeScript(options) })

  it('read the choices after readThemeChoices, with no data-umber-choices', async () => {
    await readFrom('umber.umber-theme=dark')
    expect(read().attributes).toEqual({ 'data-theme': 'dark' })
  })

  it('have one script text for a request with a cookie and one with none, which corrects', async () => {
    const plain = themeScript(options)
    await readFrom('umber.umber-theme=dark')
    const chosen = read()
    newRequest()
    await readFrom('')
    const none = read()
    expect(none.attributes).toEqual({ 'data-theme': 'light' })
    expect(none.script).toBe(chosen.script)
    expect(chosen.script).not.toBe(plain)
  })

  it('are as before in a request that reads no cookies, after one that did', async () => {
    const plain = read()
    await readFrom('umber.umber-theme=dark')
    newRequest()
    expect(read()).toEqual(plain)
  })
})
