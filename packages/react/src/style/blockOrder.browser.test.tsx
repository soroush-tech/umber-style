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

/** A component whose style writes the 600px block, the 900px block, then the 600px block again. */
function renderBox() {
  const { styled } = createStyle({}, { prefix: `bo${++count}` })
  const Box = styled('div')(
    { '@media (min-width: 600px)': { columnGap: 8 } },
    { '@media (min-width: 900px)': { columnGap: 16 } },
    { '@media (min-width: 600px)': { rowGap: 4 } }
  )
  const container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  flushSync(() => root?.render(<Box>box</Box>))
  return getComputedStyle(container.firstElementChild as Element)
}

describe('a media block written again, in a real browser', () => {
  it('lets the wider block win at a wide viewport, and the merged narrow block hold below it', async () => {
    await page.viewport(1000, 600)
    const wide = renderBox()
    expect(wide.columnGap).toBe('16px')
    expect(wide.rowGap).toBe('4px')
    await page.viewport(700, 600)
    expect(wide.columnGap).toBe('8px')
    expect(wide.rowGap).toBe('4px')
  })
})
