import { Hydrated } from '@umber-fixtures/shared/interactive'
import { ThemeProvider } from '@umber-style/react'
import { StrictMode, type ReactNode } from 'react'
import { configTheme } from '../../setup'
import { BareProbe } from './parts'

/** The same tree on the server and in the browser: a component with no provider, then the provider and the page. */
export function ConfigShell({ children }: { children: ReactNode }) {
  return (
    <StrictMode>
      <BareProbe />
      <ThemeProvider theme={configTheme}>{children}</ThemeProvider>
      <Hydrated />
    </StrictMode>
  )
}
