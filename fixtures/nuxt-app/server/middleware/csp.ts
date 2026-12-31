import { randomBytes } from 'node:crypto'
import { defineEventHandler, getQuery, setResponseHeader } from 'h3'

// With ?csp the page is sent under a policy that allows the CSS files of the build, and style elements
// by the nonce of the request only.
export default defineEventHandler((event) => {
  if (getQuery(event).csp === undefined) return
  const nonce = randomBytes(16).toString('base64')
  event.context.nonce = nonce
  setResponseHeader(event, 'content-security-policy', `style-src 'self' 'nonce-${nonce}'`)
})
