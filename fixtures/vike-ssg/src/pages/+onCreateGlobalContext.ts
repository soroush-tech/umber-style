import { setup } from '../setup'

// On the server (the development server and the prerender) and in the browser: Vike calls it once, before
// the first page renders.
export function onCreateGlobalContext(): void {
  setup()
}
