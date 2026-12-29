import { buildApp, removeApp, writeApp } from './vitest.app'

const MAIN = `import './setup'
import { styled } from '@umber-style/react'
export const Button = styled('button', { name: 'Button' })({ color: 'red' })
document.title = String(Button)
`

describe('umber()', () => {
  it('writes the class of a styled component to a CSS file', async () => {
    const root = writeApp({ 'main.ts': MAIN })
    try {
      const { css, js, warnings } = await buildApp(root)
      const [, className] = /\.(app-button-root-\w+)/.exec(css['index.css']) ?? []
      expect(js).toContain(className)
      expect(warnings).toEqual([])
    } finally {
      removeApp(root)
    }
  })
})
