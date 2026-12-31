// @vitest-environment jsdom
import { runDemos } from '@umber-style/docs-registry/run-demos'

// Every live demo of a .demo.mdx page runs.
runDemos(import.meta.dirname, ['types.demo.mdx'])
