import { themeScript } from '@umber-style/core'
import { resolveTree } from '../vitest.resolveTree'
import * as entry from '../index.server'
import { ThemeScript } from './ThemeScript'

describe('ThemeScript in the server build', () => {
  it('is the same component as the one the server entry exports', () => {
    expect(entry.ThemeScript).toBe(ThemeScript)
  })

  it('renders a script with the text of themeScript and the nonce', async () => {
    const options = { names: ['light', 'dark'], defaultTheme: 'dark' }
    const tree = await resolveTree(<ThemeScript {...options} nonce="n" />)
    expect(tree[0]).toMatchObject({
      type: 'script',
      props: { nonce: 'n', dangerouslySetInnerHTML: { __html: themeScript(options) } },
    })
  })
})
