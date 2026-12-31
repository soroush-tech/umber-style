// The examples of the reference page (`styled.docs.md`), one region each.
import { render } from '@testing-library/react'
import styled from './index'

describe('the examples of the reference page', () => {
  it('styled', () => {
    // ex styled
    const Card = styled('div')({ padding: 16 })
    // end

    const { container } = render(<Card />)
    expect(container.firstChild).toBeInstanceOf(HTMLDivElement)
  })
})
