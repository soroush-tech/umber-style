import { themeCookie } from '@umber-style/next/cookie'
import { configure } from '@umber-style/react'

// The one call of `configure` of the app: the cookie plugin keeps the choice of each theme switch where the
// server reads it (#330). The client component of the group imports it, so it runs in the browser before a
// switch mounts, and on the server, where the plugin does nothing.
configure({ plugins: [themeCookie()] })
