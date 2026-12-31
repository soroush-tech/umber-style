import { page, type DocsPage } from './page'

export const isPropValidPages: readonly DocsPage[] = [
  page('is-prop-valid', 'react', { './react': ['isPropValid'] }),
  page('is-prop-valid', 'vue', { './vue': ['isPropValid'] }),
  page('is-prop-valid', 'react-native', { './react-native': ['isPropValid'] }),
]
