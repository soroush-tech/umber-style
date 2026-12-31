// @vitest-environment jsdom
import { readDemoPages, runDemo } from '@umber-style/docs-registry/run-demos'

const { live, still } = readDemoPages(import.meta.dirname)

describe('the live demos', () => {
  it('are on every demo page but those with nothing to run in a web page', () => {
    expect(still).toEqual([
      'BindingOptions.demo.mdx',
      'CachePlugin.demo.mdx',
      'isLiveValue.demo.mdx',
      'setNonceSource.demo.mdx',
      'SharedStyleObject.demo.mdx',
      'testing.demo.mdx',
      'Theme.demo.mdx',
      'WebStyleObject.demo.mdx',
    ])
  })

  it.each(live)('%s runs', async (page) => {
    expect(await runDemo(import.meta.dirname, page)).toEqual([])
  })
})
