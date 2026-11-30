import { hydrateRoot } from 'react-dom/client'
import type { OnRenderClientSync } from 'vike/types'
import { ConfigShell } from './ConfigShell'

export const onRenderClient: OnRenderClientSync = (pageContext) => {
  const { Page } = pageContext
  hydrateRoot(
    document.getElementById('root')!,
    <ConfigShell>
      <Page />
    </ConfigShell>
  )
}
