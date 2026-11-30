import { setup } from './app/setup'

// Runs once when the server starts (next start, next dev). next build does not call it while it
// prerenders, so the root layouts call setup() too.
export function register(): void {
  setup()
}
