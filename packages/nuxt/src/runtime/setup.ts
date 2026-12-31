import '#umber/setup'
import { defineNuxtPlugin } from 'nuxt/app'

// The set-up file of the app, on the server and in the browser, before any component renders: `enforce: 'pre'`
// runs this plugin before the others.
export default defineNuxtPlugin({ name: 'umber:setup', enforce: 'pre' })
