import './setup'
import { setNonceSource } from '@umber-style/react'
import { headers } from 'next/headers'

// The nonce that proxy.ts made for the request.
setNonceSource(async () => (await headers()).get('x-nonce') ?? undefined)
