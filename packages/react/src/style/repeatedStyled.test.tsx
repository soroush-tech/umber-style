import { render } from '@testing-library/react'
import { useMemo } from 'react'
import { createCache } from '@umber-style/core'
import { createStyle } from './createStyle'

const theme = { palette: { primary: '#0000ff' } }

function setup(hasDevChecks: boolean) {
  const cache = createCache({ prefix: 'rp', hasDevChecks })
  return createStyle(theme, { prefix: 'rp', cache, hasDevChecks })
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('a styled component made inside a render', () => {
  it('is warned about once in development', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { styled } = setup(true)
    const Card = () => {
      const Box = styled('div', { name: 'InRender' })<{ tone?: number }>(({ tone }) => ({
        opacity: tone ?? 1,
      }))
      return <Box tone={1} />
    }
    const { rerender } = render(<Card />)
    for (let count = 0; count < 5; count++) rerender(<Card />)
    const repeated = warn.mock.calls.filter(([message]) =>
      String(message).includes('in-render-root')
    )
    expect(repeated).toHaveLength(1)
    expect(String(repeated[0][0])).toContain('made 3 times within 1000 ms')
  })

  it('is not warned about without the development checks', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { styled } = setup(false)
    const Card = () => {
      const Box = styled('div', { name: 'InProduction' })<{ tone?: number }>(({ tone }) => ({
        opacity: tone ?? 1,
      }))
      return <Box tone={1} />
    }
    const { rerender } = render(<Card />)
    for (let count = 0; count < 5; count++) rerender(<Card />)
    expect(warn).not.toHaveBeenCalled()
  })

  it('is not warned about at module scope, or inside useMemo', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { styled } = setup(true)
    const Once = styled('div', { name: 'Once' })<{ tone?: number }>(({ tone }) => ({
      opacity: tone ?? 1,
    }))
    const Memoised = () => {
      const Box = useMemo(
        () =>
          styled('div', { name: 'Memoised' })<{ tone?: number }>(({ tone }) => ({
            opacity: tone ?? 1,
          })),
        []
      )
      return <Box tone={1} />
    }
    const { rerender } = render(
      <>
        <Once tone={1} />
        <Memoised />
      </>
    )
    for (let count = 0; count < 5; count++) {
      rerender(
        <>
          <Once tone={1} />
          <Memoised />
        </>
      )
    }
    expect(warn).not.toHaveBeenCalled()
  })
})
