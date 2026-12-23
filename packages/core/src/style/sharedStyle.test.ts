// The type tests of the shared style: `pnpm typecheck` compiles this file, in a program where
// `react-native` is not installed, so nothing fills `NativeStyleTypes`.
import { expectTypeOf } from 'vitest'
import type {
  NativeStyleTypes,
  SharedAnyStyleInput,
  SharedKey,
  SharedObjectSheet,
  SharedPercent,
  SharedProperties,
  SharedSheetInput,
  SharedStyleFunction,
  SharedStyleInput,
  SharedStyleObject,
  SharedStyleResult,
  SharedStyleValue,
} from '../index'
import type { AnimatedDriver } from '../internal'

describe('SharedStyleObject without a native binding', () => {
  it('takes a shared key with a value that both platforms take', () => {
    const style: SharedStyleObject = {
      display: 'flex',
      position: 'absolute',
      flexDirection: 'row',
      overflow: 'hidden',
      padding: 8,
      width: '50%',
      height: 'auto',
      opacity: 0.5,
      fontWeight: '600',
      color: '#111111',
    }
    expect(style.display).toBe('flex')
  })

  it('refuses a value that only the web takes, at the top level', () => {
    const grid: SharedStyleObject = {
      // @ts-expect-error `grid` is a value of the web only: it belongs in the `web` part
      display: 'grid',
    }
    const sticky: SharedStyleObject = {
      // @ts-expect-error `sticky` is a value of the web only
      position: 'sticky',
    }
    // @ts-expect-error a number is not a value of `overflow`
    const overflow: SharedStyleObject = { overflow: 1 }
    expect([grid, sticky, overflow]).toHaveLength(3)
  })

  it('takes the web only values in the web part', () => {
    const style: SharedStyleObject = { web: { display: 'grid', '&:hover': { color: 'red' } } }
    expect(style.web).toBeTruthy()
  })

  it('takes any keys in the native part while nothing is merged into NativeStyleTypes', () => {
    expectTypeOf<NativeStyleTypes>().not.toHaveProperty('style')
    const style: SharedStyleObject = {
      native: { elevation: 2, anything: [1, 2], nested: { a: 1 } },
    }
    expect(style.native).toBeTruthy()
    const off: SharedStyleObject = { native: false }
    expect(off.native).toBe(false)
  })

  it('takes a value of useStyleValue as a property value', () => {
    const left: SharedStyleValue<SharedPercent> = { get: () => '10%' }
    const style: SharedStyleObject = { left }
    expect(style.left).toBe(left)
  })
})

describe('AnimatedDriver without a native binding', () => {
  it('takes any driver, and knows nothing of its argument or its result', () => {
    expectTypeOf<AnimatedDriver['bind']>().parameter(0).toBeNever()
    expectTypeOf<AnimatedDriver['bind']>().returns.toBeUnknown()
  })
})

describe('the types built from it', () => {
  it('are made of the shared style object', () => {
    expectTypeOf<SharedStyleResult>().toEqualTypeOf<SharedStyleObject | null | undefined | false>()
    expectTypeOf<SharedStyleFunction<{ a: 1 }, { b: 2 }>>().toEqualTypeOf<
      (props: { b: 2 } & { theme: { a: 1 } }) => SharedStyleResult
    >()
    expectTypeOf<SharedStyleInput>().toEqualTypeOf<
      SharedStyleObject | SharedStyleFunction<never, never>
    >()
    expectTypeOf<SharedAnyStyleInput<{ a: 1 }>>().toEqualTypeOf<
      // oxlint-disable-next-line typescript/no-explicit-any
      SharedStyleObject | SharedStyleFunction<{ a: 1 }, any>
    >()
    expectTypeOf<SharedSheetInput<'a', number>>().toEqualTypeOf<
      Record<'a', SharedStyleObject> | ((theme: number) => Record<'a', SharedStyleObject>)
    >()
    expectTypeOf<SharedObjectSheet<'a'>>().toEqualTypeOf<
      Record<'a', SharedStyleObject> & { call?: never }
    >()
    expectTypeOf<keyof SharedProperties>().toEqualTypeOf<SharedKey>()
  })
})
