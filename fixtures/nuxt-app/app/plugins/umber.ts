import '../setup'
import { defineNuxtPlugin } from 'nuxt/app'

// The set-up file, before any component renders, on the server and in the browser: `enforce: 'pre'` runs
// this plugin before the others.
export default defineNuxtPlugin({ name: 'umber:setup', enforce: 'pre' })
