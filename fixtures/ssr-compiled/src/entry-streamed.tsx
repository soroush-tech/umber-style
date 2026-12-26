import './setup'
import { hydrateRoot } from 'react-dom/client'
import { Document } from './Document'

declare global {
  interface Window {
    /** The CSS files that the server linked. */
    cssFiles: readonly string[]
  }
}

hydrateRoot(document, <Document css={window.cssFiles} />)
