import { useTheme } from '@umber-style/react'

export const dynamic = 'force-dynamic'

// A server component that reads the theme of the default style. Nothing under /registry configures it:
// the theme of the providers file is given to a provider of a client file, never to `configure`. Only
// the routes under /config do, from the same server process.
export default function RegistryServerThemePage() {
  return <code data-testid="registry-server-theme">{JSON.stringify(useTheme())}</code>
}
