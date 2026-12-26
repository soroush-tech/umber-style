import { NextResponse, type NextRequest } from 'next/server'

// A strict policy with a new nonce for each request. 'self' lets the CSS files of the build in.
export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64')
  const policy = `style-src 'self' 'nonce-${nonce}'; script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`
  const headers = new Headers(request.headers)
  headers.set('x-nonce', nonce)
  headers.set('content-security-policy', policy)
  const response = NextResponse.next({ request: { headers } })
  response.headers.set('content-security-policy', policy)
  return response
}

export const config = { matcher: ['/csp', '/csp/:path*', '/edge'] }
