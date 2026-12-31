// @vitest-environment jsdom
import { runDemos } from '@umber-style/docs-registry/run-demos'

// Every live demo of a .demo.mdx page runs. React Native runs in no web page.
runDemos(import.meta.dirname, ['react-native.demo.mdx'])
