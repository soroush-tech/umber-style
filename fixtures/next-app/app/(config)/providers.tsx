'use client'

import type { ReactNode } from 'react'
// The components first, the theme module after them, as the files of a design system do. The providers
// file is above the provider of the server build in the tree, so the default style of the browser is
// configured before that provider's browser part renders.
import './client-parts'
import './theme'

export default function Providers({ children }: Readonly<{ children: ReactNode }>) {
  return <>{children}</>
}
