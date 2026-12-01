import { setup } from './app/setup'

// Runs in the browser before the app hydrates: the default style of the browser has its plugins by the
// time the first client component renders.
setup()
