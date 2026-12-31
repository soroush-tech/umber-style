// @vitest-environment jsdom
import { runDemos } from '@umber-style/docs-registry/run-demos'

// Every live demo of a .demo.mdx page runs. The others have nothing to run in a web page.
runDemos(import.meta.dirname, ['configure.demo.mdx', 'ThemeScript.demo.mdx', 'next.demo.mdx'])
