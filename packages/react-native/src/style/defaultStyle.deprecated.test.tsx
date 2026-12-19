import { render } from '@testing-library/react'
import { createDefaultStyle } from './defaultStyle'

// The message prints once for the life of the module, so this file holds the one test that counts it.
const MESSAGE =
  '@umber-style/react-native: lengthKeys is deprecated and will be removed in 1.0; write lengths with px() and rem()'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('configure of the default style and a deprecated option', () => {
  it('warns about lengthKeys at configure, before anything renders, and once in total', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { configure, styled } = createDefaultStyle()
    configure({ lengthKeys: ['space'] })
    expect(warn.mock.calls).toEqual([[MESSAGE]])
    const View = () => <i />
    const Box = styled(View)({ padding: 4 })
    render(<Box />)
    expect(warn.mock.calls).toEqual([[MESSAGE]])
  })

  it('says nothing when configure is given no lengthKeys', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    createDefaultStyle().configure({ remBase: 20 })
    expect(warn).not.toHaveBeenCalled()
  })
})
