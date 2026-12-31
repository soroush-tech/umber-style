import { page, type DocsPage } from './page'

export const viteReactPages: readonly DocsPage[] = [
  page(
    'vite-react',
    'umber',
    { '.': ['umber', 'UmberOptions'] },
    { entry: 'umber', isLive: false }
  ),
  page(
    'vite-react',
    'runtime',
    { './runtime': ['compiled', 'leaveOut', 'CompiledStyles', 'registerCompiled', 'withPlan'] },
    { isLive: false }
  ),
]
