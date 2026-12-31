// @vitest-environment jsdom
import { join } from 'node:path'
import { runDemos } from './runDemos'

runDemos(join(import.meta.dirname, '../demo-fixtures'), ['Still.demo.mdx'])
