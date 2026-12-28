import { render } from '@testing-library/react'
import { at as coreAt, type WebNested } from '@umber-style/core'
import { act } from 'react'
import { Pressable } from 'react-native'
import { platform } from '../../vitest.react-native'
import { at, createStyle, em, state, StyleSheet, type NativeStyleResult } from '../index'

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
    // @ts-expect-error a wrong value
    expect(at(state('pressed'), { opacity: 'x' })).toBeDefined()
    // @ts-expect-error a key that is not a style
    expect(at(state('pressed'), { notAStyle: 1 })).toBeDefined()
    // @ts-expect-error a key that is not a style, next to one that is
    expect(at(state('pressed'), { opacity: 1, notAStyle: 1 })).toBeDefined()
    // @ts-expect-error a key that an item of a transform does not have
    expect(at(state('pressed'), { transform: [{ scale: 1, depth: 1 }] })).toBeDefined()
    // @ts-expect-error a key that holds no nested style
    expect(at('pressed', { opacity: 1 })).toBeDefined()
  })

  it('keeps the type of the style, which is then a style of the web too where it can be one', () => {
    const empty: WebNested = at(state('focused'), {})
    const half: WebNested = at(state('focused'), { opacity: 0.5 })
    expect([empty, half]).toEqual([
      { '@state focused': {} },
      { '@state focused': { opacity: 0.5 } },
    ])
    const style = { elevation: 2 }
    expectTypeOf(at(state('pressed'), style)['@state pressed']).toEqualTypeOf<typeof style>()
  })

  it('takes a style held in a variable, an entry of a sheet, and nothing', () => {
    const sheet = StyleSheet.create({ box: { opacity: 1 } })
    expect(at(state('pressed'), sheet.box)['@state pressed']).toBe(sheet.box)
    const result = null as NativeStyleResult
    expectTypeOf(at(state('pressed'), result)['@state pressed']).toEqualTypeOf<NativeStyleResult>()
    expect(at(state('pressed'), false)).toEqual({ '@state pressed': false })
  })
})
