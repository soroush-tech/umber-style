// @vitest-environment jsdom
import { join } from 'node:path'
import { readDemoPages, runDemo } from './runDemos'

const folder = join(import.meta.dirname, '../demo-fixtures')

it('tells the pages with a live demo from those with none', () => {
  expect(readDemoPages(folder)).toEqual({
    live: ['Counter.demo.mdx', 'Faulty.demo.mdx', 'Greeting.demo.mdx'],
    still: ['Still.demo.mdx'],
  })
})

it.each(['Counter.demo.mdx', 'Greeting.demo.mdx'])('finds nothing wrong in %s', async (page) => {
  expect(await runDemo(folder, page)).toEqual([])
})

it('says what is wrong in a demo that logs, renders nothing and has a style attribute', async () => {
  const problems = await runDemo(folder, 'Faulty.demo.mdx')
  expect(problems).toContain('logged: a fault')
  expect(problems.slice(-2)).toEqual(['nothing rendered', 'a style attribute'])
})
