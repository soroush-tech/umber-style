import { configure, getEngine } from '@umber-style/react'
import { configTheme } from './setup'

/**
 * What a hot reload of the setup module does in the browser: `configure` again, with other options. The
 * development tier imports this module from the page and calls it; nothing in the app does.
 */
export function reconfigure(): string {
  configure({ prefix: 'cfg2', serverTheme: configTheme })
  return getEngine().cache.prefix
}
