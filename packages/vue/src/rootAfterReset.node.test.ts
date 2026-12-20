// @vitest-environment node
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createCache, extractPageStyles } from '@umber-style/core'
import { createStyle } from './createStyle'
import { resetForTests } from './testing'

afterEach(() => resetForTests())

const light = { palette: { primary: '#0000ff' } }
const dark = { palette: { primary: '#8888ff' } }

describe('a Vue page rendered after resetForTests', () => {
  it('holds no root rule of the test before, on a cache the test holds across the reset', async () => {
    const cache = createCache({ prefix: 'rr' })
    const first = createStyle(light, { cache })
    const Box = first.styled('div')(({ theme }) => ({ color: theme.palette.primary }))
    const themes = { light, dark }
    const before = await renderToString(
      createSSRApp(() => h(first.ThemeProvider, { themes, defaultTheme: 'light' }, () => h(Box)))
    )
    expect(extractPageStyles(cache, before).css).toContain(':root[data-theme="dark"]')
    resetForTests()
    const second = createStyle(light, { cache })
    const Plain = second.styled('div')(({ theme }) => ({ color: theme.palette.primary }))
    const after = await renderToString(createSSRApp(() => h(Plain)))
    expect(extractPageStyles(cache, after).css).not.toContain(':root')
  })
})
