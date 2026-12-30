import { act, render } from '@testing-library/react'
import { createElement, type ElementType } from 'react'
import { expectTypeOf } from 'vitest'
import { createCache, createMemorySheet } from '@umber-style/core'
import { createStyle as createWebStyle } from './index'
import { createStyle as createNativeStyle } from '@umber-style/react-native'
import { animated } from '@umber-style/react-native/animated'
import type { SharedStyleValue, SharedStyleValueSetter } from './shared'
import {
  createStyle,
  useStyleValue,
  type SharedPercent,
  type SharedStyleObject,
  type SharedUseStyleValue,
} from '@umber-style/react-hybrid'

const theme = { palette: { text: '#111111' } }

/** The one source: a slider whose thumb reads a value, written once against the shared types; it takes what the platform gives, the hook and a host component made by `styled`. */
function createSource(useValue: SharedUseStyleValue, Thumb: ElementType) {
  const seen = {
    renders: 0,
    value: undefined as SharedStyleValue<SharedPercent> | undefined,
    set: undefined as SharedStyleValueSetter<SharedPercent> | undefined,
  }
  function Slider() {
    const [left, setLeft] = useValue('10%')
    seen.renders += 1
    seen.value = left
    seen.set = setLeft
    const style: SharedStyleObject = { left }
    return <Thumb style={style} />
  }
  return { Slider, seen }
}

describe('one source with useStyleValue on the web', () => {
  it('writes the class once, reads the variable, and writes the value on the element with no render and no new rule', () => {
    const sheet = createMemorySheet()
    const cache = createCache({ prefix: 'w', sheet, hasLayers: false })
    const web = createWebStyle(theme, { prefix: 'w', cache })
    const { Slider, seen } = createSource(
      web.useStyleValue,
      web.styled('div')({ position: 'absolute', top: 0 })
    )
    const { container } = render(<Slider />)
    const className = container.firstElementChild?.className
    expect(sheet.rules.filter((rule) => rule.includes(`.${className}{`))).toEqual([
      `.${className}{position:absolute;top:0;left:var(${readVariable(seen.value)}, 10%);}`,
    ])
    const rules = [...sheet.rules]
    const value = seen.value as SharedStyleValue<SharedPercent>
    const set = seen.set as SharedStyleValueSetter<SharedPercent>
    expect(value.get()).toBe('10%')
    act(() => {
      for (let step = 1; step <= 300; step += 1) set(`${step / 10}%`)
    })
    expect(value.get()).toBe('30%')
    act(() => set((previous) => `${Number.parseFloat(previous) + 5}%`))
    expect(value.get()).toBe('35%')
    expect(seen.renders).toBe(1)
    expect([...sheet.rules]).toEqual(rules)
    expect(container.firstElementChild?.className).toBe(className)
    // The styled element reads the value, so it is written on the element; the rule on :root keeps its first value.
    const element = container.firstElementChild as HTMLElement
    expect(element.style.getPropertyValue(readVariable(seen.value))).toBe('35%')
    expect(declaredValue('w-values')).toBe('10%')
  })
})

describe('one source with useStyleValue on React Native', () => {
  it('hands the shared value to the style, and a set changes it with no render', () => {
    const native = createNativeStyle(theme, { animated })
    const calls: Record<string, unknown>[] = []
    const View = (props: Record<string, unknown>) => {
      calls.push(props)
      return createElement('view')
    }
    const { Slider, seen } = createSource(
      native.useStyleValue,
      native.styled(View)({ position: 'absolute', top: 0 })
    )
    render(<Slider />)
    const value = seen.value as SharedStyleValue<SharedPercent>
    const set = seen.set as SharedStyleValueSetter<SharedPercent>
    expect(value.get()).toBe('10%')
    expect(calls).toHaveLength(1)
    expect(calls[0].style).toEqual([{ position: 'absolute', top: 0 }, { left: value }])
    expect((calls[0].style as { left?: unknown }[])[1].left).toBe(value)
    act(() => {
      for (let step = 1; step <= 300; step += 1) set(`${step / 10}%`)
    })
    expect(value.get()).toBe('30%')
    act(() => set((previous) => `${Number.parseFloat(previous) + 5}%`))
    expect(value.get()).toBe('35%')
    expect(seen.renders).toBe(1)
    expect(calls).toHaveLength(1)
  })

  it('renders a plain value without the animated entry, and a set renders the component once', () => {
    const native = createNativeStyle(theme)
    const calls: Record<string, unknown>[] = []
    const View = (props: Record<string, unknown>) => {
      calls.push(props)
      return createElement('view')
    }
    const { Slider, seen } = createSource(
      native.useStyleValue,
      native.styled(View)({ position: 'absolute' })
    )
    render(<Slider />)
    expect(calls[0].style).toEqual([{ position: 'absolute' }, { left: '10%' }])
    const set = seen.set as SharedStyleValueSetter<SharedPercent>
    act(() => {
      for (let step = 1; step <= 300; step += 1) set(`${step / 10}%`)
    })
    expect(seen.renders).toBe(2)
    expect(calls).toHaveLength(2)
    expect(calls[1].style).toEqual([{ position: 'absolute' }, { left: '30%' }])
    act(() => set((previous) => `${Number.parseFloat(previous) + 5}%`))
    expect((seen.value as SharedStyleValue<SharedPercent>).get()).toBe('35%')
    expect(calls[2].style).toEqual([{ position: 'absolute' }, { left: '35%' }])
  })
})

const percent = { get: () => '10%' } as SharedStyleValue<SharedPercent>
const count = { get: () => 1 } as SharedStyleValue<number>

describe('the shared types of useStyleValue', () => {
  it('takes a number or a percentage, and gives a value of the kind and a setter of the kind', () => {
    expectTypeOf(useStyleValue).toEqualTypeOf<SharedUseStyleValue>()
    expectTypeOf(createStyle({}).useStyleValue).toEqualTypeOf<SharedUseStyleValue>()
    expectTypeOf(useStyleValue).toBeCallableWith(10)
    expectTypeOf(useStyleValue).toBeCallableWith('10%')
    // @ts-expect-error a unit is for the web entry; the shared form has none
    expectTypeOf(useStyleValue).toBeCallableWith(10, '%')
    // @ts-expect-error text that is not a percentage
    expectTypeOf(useStyleValue).toBeCallableWith('10px')
    expectTypeOf<ReturnType<SharedUseStyleValue>>().toEqualTypeOf<
      [SharedStyleValue<SharedPercent>, SharedStyleValueSetter<SharedPercent>]
    >()
  })

  it('has get() and nothing else a platform alone has, and a setter of the kind of the first value', () => {
    expectTypeOf(count.get()).toEqualTypeOf<number>()
    expectTypeOf(percent.get()).toEqualTypeOf<SharedPercent>()
    expectTypeOf(count).not.toHaveProperty('value')
    expectTypeOf<SharedStyleValueSetter<number>>()
      .parameter(0)
      .toEqualTypeOf<number | ((previous: number) => number)>()
    expectTypeOf<SharedStyleValueSetter<SharedPercent>>().toBeCallableWith('40%')
    // @ts-expect-error a percentage stays a percentage
    expectTypeOf<SharedStyleValueSetter<SharedPercent>>().toBeCallableWith(40)
    // @ts-expect-error a value is a reference: arithmetic on it is a type error
    expect(typeof (percent + 1)).toBe('string')
  })

  it('is a property value of a shared style, in the web part too', () => {
    const style: SharedStyleObject = { left: percent, opacity: count, web: { top: percent } }
    expectTypeOf(style).toEqualTypeOf<SharedStyleObject>()
    // @ts-expect-error an object that is not a value of useStyleValue
    const wrong: SharedStyleObject = { left: { other: true } }
    expectTypeOf(wrong).toBeObject()
  })
})

/** The variable of `value`: its name, read from the reference that a style writes for it. */
function readVariable(value: SharedStyleValue | undefined): string {
  return String(value).slice('var('.length).split(',')[0]
}

/** What the rule of the values of one prefix declares, as the one value it holds. */
function declaredValue(key: string): string {
  const element = document.head.querySelector(`style[data-style="${key}"]`) as HTMLStyleElement
  const { style } = (element.sheet as CSSStyleSheet).cssRules[0] as CSSStyleRule
  return style.getPropertyValue(style[0])
}
