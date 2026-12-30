// @vitest-environment node
import { resetForTests as core } from '@umber-style/core/testing'
import { resetForTests as react } from '@umber-style/react/testing'
import { resetForTests as reactNative } from '@umber-style/react-native/testing'
import { resetForTests as vue } from '@umber-style/vue/testing'
import { resetForTests } from './testing'

describe('the testing entry of @umber-style/react-hybrid', () => {
  it('is the resetForTests of the core, as every binding gives it', () => {
    expect(resetForTests).toBe(core)
    expect(react).toBe(core)
    expect(reactNative).toBe(core)
    expect(vue).toBe(core)
  })
})
