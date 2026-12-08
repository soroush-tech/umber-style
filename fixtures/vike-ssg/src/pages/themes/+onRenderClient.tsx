import { StrictMode } from 'react'
import { createRoot, hydrateRoot, type Root } from 'react-dom/client'
import type { OnRenderClientSync } from 'vike/types'

// The page renders its own outermost provider, so it hydrates without the shell of the other pages.
let root: Root | undefined

export const onRenderClient: OnRenderClientSync = (pageContext) => {
  const { Page } = pageContext
  const page = (
    <StrictMode>
      <Page />
    </StrictMode>
  )
  const container = document.getElementById('root')!
  if (pageContext.isHydration) {
    root = hydrateRoot(container, page)
  } else {
    root ??= createRoot(container)
    root.render(page)
  }
}
