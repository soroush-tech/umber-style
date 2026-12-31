import type { ThemeChoices } from '@umber-style/vue'
import { createSSRApp } from 'vue'
import { createApp } from './app'
import './style'
import { createThemesApp } from './themesApp'

/** The theme choices that the server rendered /themes-cookie with. */
declare global {
  interface Window {
    __themeChoices?: ThemeChoices
  }
}

const { __themeChoices: choices } = window
const app = choices ? createThemesApp(choices) : createApp(window.location.pathname)
createSSRApp(app).mount('#root')
