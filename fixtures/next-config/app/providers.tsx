'use client'

import type { ReactNode } from 'react'
import './client-parts'

// A client component that sits above or below the provider of the server build, as the two layouts
// have it: it configures nothing, so the order of the two does not matter.
export default function Providers({ children }: Readonly<{ children: ReactNode }>) {
  return <>{children}</>
}
