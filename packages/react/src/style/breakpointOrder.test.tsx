import { render } from '@testing-library/react'
import { createCache, createMemorySheet } from '@umber-style/core'
import { createStyle } from './createStyle'

/** The widths of the `min-width` blocks in `rules`, in the order they are written. */
function readWidths(rules: readonly string[]): number[] {
  return rules.flatMap((rule) => {
    const width = /^@media \(min-width: (\d+)px\)/.exec(rule)
    return width ? [Number(width[1])] : []
  })
}

describe('breakpoint blocks through a styled component that wraps another', () => {
  it('writes them ascending, the widest last, whichever component named which first', () => {
    const sheet = createMemorySheet()
    const { styled } = createStyle(
      {},
      {
        prefix: 'bp',
        cache: createCache({ hasLayers: false, hasPruning: false, prefix: 'bp', sheet }),
      }
    )
    const Grid = styled('div')({ '@media (min-width: 1200px)': { columnGap: 3 } })
    const Wide = styled(Grid)({
      '@media (min-width: 600px)': { columnGap: 1 },
      '@media (min-width: 840px)': { columnGap: 2 },
      '@media (min-width: 1600px)': { columnGap: 4 },
    })
    render(<Wide>cells</Wide>)
    expect(readWidths(sheet.rules)).toEqual([600, 840, 1200, 1600])
  })
})
