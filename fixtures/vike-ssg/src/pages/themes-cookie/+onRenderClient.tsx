import { StrictMode } from 'react'
import { createRoot, hydrateRoot, type Root } from 'react-dom/client'
import type { OnRenderClientSync } from 'vike/types'

// As the page at /themes, with the choices that the server rendered with.
let root: Root | undefined

export const onRenderClient: OnRenderClientSync = (pageContext) => {
  const { Page, choices } = pageContext
  const page = (
    <StrictMode>
      <Page choices={choices} />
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
