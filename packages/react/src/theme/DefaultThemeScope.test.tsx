import { render } from '@testing-library/react'
import { readSharedState } from '@umber-style/core/internal'
import { ThemeScope, useThemeClass } from './DefaultThemeScope'
import { createDefaultStyle } from '../style'

const KEY = 'react.default-style@1'

describe('ThemeScope and useThemeClass of the client reference module', () => {
  it('throw a message that names the cause when the client build has made no default style', () => {
    expect(() => useThemeClass()).toThrow(/need the client build of @umber-style\/react/)
    expect(() => ThemeScope({ children: null })).toThrow(/need the client build/)
  })

  it('read the default style of the client entry when they are called', () => {
    readSharedState(KEY, createDefaultStyle)
    let scoped: string | undefined = 'unset'
    const Probe = () => {
      scoped = useThemeClass()
      return <i data-testid="child" />
    }
    const { getByTestId } = render(
      <ThemeScope>
        <Probe />
      </ThemeScope>
    )
    // With no nested provider above, the scope is its children alone and there is no class.
    expect(getByTestId('child').parentElement?.tagName).toBe('DIV')
    expect(scoped).toBeUndefined()
  })
})
