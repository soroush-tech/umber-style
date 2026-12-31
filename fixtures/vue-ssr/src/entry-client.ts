import { createSSRApp } from 'vue'
import { createApp } from './app'
import './style'
import { createThemesApp } from './themesApp'

// The plugin of theme cookies reads what the server rendered /themes-cookie with from <html>.
const { pathname } = window.location
const app = pathname === '/themes-cookie' ? createThemesApp() : createApp(pathname)
createSSRApp(app).mount('#root')
