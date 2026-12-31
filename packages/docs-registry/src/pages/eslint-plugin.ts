import { page, type DocsPage } from './page'

export const eslintPluginPages: readonly DocsPage[] = [
  page(
    'eslint-plugin',
    'plugin',
    { '.': ['plugin', 'createPlugin', 'PluginOptions', 'UmberPlugin'] },
    { isLive: false }
  ),
  page(
    'eslint-plugin',
    'rules',
    { '.': ['createRule', 'RuleDefinition', 'isUmberSource'] },
    { isLive: false }
  ),
]
