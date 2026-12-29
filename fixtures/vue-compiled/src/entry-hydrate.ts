import './setup'
import { createSSRApp } from 'vue'
import App from './App.vue'
import { reads } from './reads'

// For the tests, which ask whether the browser read the styles of a compiled base.
Object.assign(window, { reads })

createSSRApp(App).mount('#root')
