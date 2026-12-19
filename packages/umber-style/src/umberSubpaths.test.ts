// @vitest-environment node
import * as packageRtl from '@umber-style/rtl'
import packageReact, * as packageReactNames from '@umber-style/is-prop-valid/react'
import packageNative, * as packageNativeNames from '@umber-style/is-prop-valid/react-native'
import packageVue, * as packageVueNames from '@umber-style/is-prop-valid/vue'
import isPropValidNative, * as nativeNames from './is-prop-valid-react-native'
import isPropValidReact, * as reactNames from './is-prop-valid-react'
import isPropValidVue, * as vueNames from './is-prop-valid-vue'
import * as rtl from './rtl'

describe('the subpaths that re-export a package', () => {
  it('umber-style/rtl has the names of @umber-style/rtl, the same values', () => {
    expect(Object.keys(rtl).sort()).toEqual(Object.keys(packageRtl).sort())
    expect(rtl.rtl).toBe(packageRtl.rtl)
    expect(rtl.dir).toBe(packageRtl.dir)
  })

  it('each umber-style/is-prop-valid subpath has the names and the default of its package', () => {
    const pairs = [
      [reactNames, isPropValidReact, packageReactNames, packageReact],
      [vueNames, isPropValidVue, packageVueNames, packageVue],
      [nativeNames, isPropValidNative, packageNativeNames, packageNative],
    ] as const
    for (const [names, value, packageNames, packageValue] of pairs) {
      expect(Object.keys(names).sort()).toEqual(Object.keys(packageNames).sort())
      expect(value).toBe(packageValue)
      expect(names.isPropValid).toBe(packageNames.isPropValid)
      expect(value).toBe(names.isPropValid)
    }
  })
})
