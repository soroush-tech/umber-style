import type { Config } from 'vike/types'

// Rendered for each request, from its theme cookies, and not prerendered like the other pages.
export default {
  prerender: false,
  passToClient: ['choices'],
} satisfies Config
