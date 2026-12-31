import type { ThemeChoices } from '@umber-style/server/cookie'
import { cache } from 'react'

/**
 * What the request of server components has read so far: `cache` of React gives each request its own object,
 * and outside a render of server components each call a new one.
 */
export const readRequestRecord = cache((): { choices?: ThemeChoices } => ({}))
