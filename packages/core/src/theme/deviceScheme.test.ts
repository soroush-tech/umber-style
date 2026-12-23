import { readDeviceDark, watchDeviceScheme } from './deviceScheme'

/** A `matchMedia` of the dark preference that a test turns, with its listeners. */
function stubDevice(isDark: boolean) {
  const listeners = new Set<() => void>()
  const device = { isDark, listeners, queries: [] as string[] }
  vi.stubGlobal('matchMedia', (query: string) => {
    device.queries.push(query)
    return {
      get matches() {
        return device.isDark
      },
      addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
      removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
    }
  })
  return device
}

describe('the colour scheme of the device', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('says whether the device prefers dark', () => {
    const device = stubDevice(true)
    expect(readDeviceDark()).toBe(true)
    device.isDark = false
    expect(readDeviceDark()).toBe(false)
    expect(device.queries[0]).toBe('(prefers-color-scheme: dark)')
  })

  it('calls the listener on a change until it is stopped', () => {
    const device = stubDevice(false)
    const listener = vi.fn()
    const stop = watchDeviceScheme(listener)
    for (const each of device.listeners) each()
    stop()
    expect(listener).toHaveBeenCalledTimes(1)
    expect(device.listeners.size).toBe(0)
  })

  it('is light, with nothing to watch, where there is no matchMedia', () => {
    vi.stubGlobal('matchMedia', undefined)
    expect(readDeviceDark()).toBe(false)
    expect(() => watchDeviceScheme(() => {})()).not.toThrow()
  })
})
