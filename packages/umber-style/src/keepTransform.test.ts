import { keep } from '@umber-style/rtl'
import { styled } from '@umber-style/react'
import type { SharedStyleObject } from '@umber-style/react-hybrid'
import { StyleSheet } from '@umber-style/react-native'

describe('keep() of a transform list', () => {
  it('compiles in the native part of a shared style', () => {
    const indicator = (shift: number, scale: number) =>
      ({
        native: { transform: keep([{ translateX: shift }, { scaleX: scale }]) },
      }) satisfies SharedStyleObject
    expect(indicator(1, 2)).toBeDefined()
  })

  it('compiles in a style of React Native', () => {
    const sheet = StyleSheet.create({
      indicator: { transform: keep([{ translateX: 1 }, { scaleX: 2 }]) },
    })
    expect(sheet).toBeDefined()
  })

  it('is still a type error in a style of the web and at the top of a shared style', () => {
    // @ts-expect-error a web transform is text, not a list
    const web = styled('div')({ transform: keep([{ translateX: 1 }]) })
    // @ts-expect-error at the top of a shared style `transform` is web text
    const shared = { transform: keep([{ translateX: 1 }]) } satisfies SharedStyleObject
    expect([web, shared]).toBeDefined()
  })
})
