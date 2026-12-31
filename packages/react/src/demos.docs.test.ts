// @vitest-environment jsdom
import { readDemoPages, runDemo } from '@umber-style/docs-registry/run-demos'

const { live, still } = readDemoPages(import.meta.dirname)

describe('the live demos', () => {
  it('are on every demo page but those with nothing to run in a web page', () => {
    expect(still).toEqual(['configure.demo.mdx', 'next.demo.mdx', 'ThemeScript.demo.mdx'])
  })

  it.each(live)('%s runs', async (page) => {
    expect(await runDemo(import.meta.dirname, page)).toEqual([])
  })
})
