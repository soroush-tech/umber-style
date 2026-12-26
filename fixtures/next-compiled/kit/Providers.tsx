'use client'

import './setup'
import { ThemeProvider } from '@umber-style/react'
import type { ReactNode } from 'react'
import { Hydrated } from './Hydrated'

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider theme={{}}>
      {children}
      <Hydrated />
    </ThemeProvider>
  )
}
