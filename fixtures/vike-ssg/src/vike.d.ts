import type { ThemeChoices } from '@umber-style/react'
import type { ReactNode } from 'react'

declare global {
  namespace Vike {
    interface PageContext {
      Page: (props: { choices?: ThemeChoices }) => ReactNode
      /** The theme choices of the request, on the page that is rendered for each one. */
      choices?: ThemeChoices
    }
  }
}

export {}
