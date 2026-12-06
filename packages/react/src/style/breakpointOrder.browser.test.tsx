import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { page } from 'vitest/browser'
import { createStyle } from './createStyle'

let count = 0
let root: Root | undefined

afterEach(() => {
  if (root) flushSync(() => root?.unmount())
  root = undefined
  document.head.innerHTML = ''
  document.body.innerHTML = ''
})

/** A component that wraps another: the inner one names the 1200px block first, the outer one adds the narrower ones. */
function renderGrid() {
  const { styled } = createStyle({}, { prefix: `bp${++count}` })
  const Inner = styled('div')({ '@media (min-width: 1200px)': { maxWidth: 1200 } })
  const Grid = styled(Inner)({
    '@media (min-width: 600px)': { maxWidth: 600 },
    '@media (min-width: 840px)': { maxWidth: 840 },
  })
  const container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  flushSync(() => root?.render(<Grid>grid</Grid>))
  return getComputedStyle(container.firstElementChild as Element)
}

describe('breakpoint blocks named out of order, in a real browser', () => {
  it('lets the widest block that matches win at each width', async () => {
    await page.viewport(1440, 600)
    const grid = renderGrid()
    expect(grid.maxWidth).toBe('1200px')
    await page.viewport(900, 600)
    expect(grid.maxWidth).toBe('840px')
    await page.viewport(700, 600)
    expect(grid.maxWidth).toBe('600px')
    await page.viewport(400, 600)
    expect(grid.maxWidth).toBe('none')
  })
})
