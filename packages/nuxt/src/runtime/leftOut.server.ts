import { leaveOut } from '@umber-style/vite-vue/runtime'
import { defineNuxtPlugin } from 'nuxt/app'
import { files, styles } from 'virtual:umber-nuxt/left-out'

// Once for the server: the static styles of the CSS files that every page links stay out of the HTML.
leaveOut(styles, files)

export default defineNuxtPlugin({ name: 'umber:left-out' })
