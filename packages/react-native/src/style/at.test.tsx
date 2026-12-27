import { render } from '@testing-library/react'
import { at as coreAt } from '@umber-style/core'
import { act } from 'react'
import { Pressable } from 'react-native'
import { platform } from '../../vitest.react-native'
import { at, createStyle, em, state } from '../index'

describe('at', () => {
  it('is the function of the core', () => {
    expect(at).toBe(coreAt)
  })

  it('takes a style that only the platform has, and the component gets it in the state', () => {
    const Button = createStyle({}).styled(Pressable)({
      opacity: 1,
      ...at(state('pressed'), { transform: [{ scale: 0.96 }], elevation: 2 }),
    })
    render(<Button testID="at" />)
    const record = platform.pressable('at')
    act(() => record.pressIn())
    expect(record.style).toEqual([
      expect.objectContaining({ transform: [{ scale: 0.96 }], elevation: 2 }),
    ])
  })

  it('takes a length in em and nothing, and rejects what the platform does not have', () => {
    expect(at('@media (width >= 600px)', { padding: em(1) })).toBeDefined()
    expect(at(state('focused'), undefined)).toEqual({ '@state focused': undefined })
    // @ts-expect-error a misspelt property
    expect(at(state('pressed'), { opacty: 1 })).toBeDefined()
    // @ts-expect-error a property of the web alone
    expect(at(state('pressed'), { gridArea: 'a' })).toBeDefined()
    // @ts-expect-error a key that holds no nested style
    expect(at('pressed', { opacity: 1 })).toBeDefined()
  })
})
