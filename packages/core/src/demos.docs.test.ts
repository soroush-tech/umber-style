// @vitest-environment jsdom
import { runDemos } from '@umber-style/docs-registry/run-demos'

// Every live demo of a .demo.mdx page runs. The others have nothing to run in a web page.
runDemos(import.meta.dirname, [
  'BindingOptions.demo.mdx',
  'setNonceSource.demo.mdx',
  'CachePlugin.demo.mdx',
  'WebStyleObject.demo.mdx',
  'SharedStyleObject.demo.mdx',
  'Theme.demo.mdx',
  'isLiveValue.demo.mdx',
  'testing.demo.mdx',
])
