import { page, type DocsPage } from './page'

export const viteVuePages: readonly DocsPage[] = [
  page('vite-vue', 'umber', { '.': ['umber', 'UmberOptions'] }, { entry: 'umber', isLive: false }),
  page(
    'vite-vue',
    'runtime',
    { './runtime': ['compiled', 'leaveOut', 'CompiledStyles', 'registerCompiled', 'withPlan'] },
    { isLive: false }
  ),
]
