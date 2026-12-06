import { readFileSync } from 'node:fs'
import type { Easing } from './easing'
import { evaluate } from './evaluate'
import { fromCss, toCss } from './easingCss'

function readFixture<T>(name: string): T {
  return JSON.parse(readFileSync(new URL(`../fixtures/${name}`, import.meta.url), 'utf8')) as T
}

interface LinearCase {
  name: string
  easing: Easing
  css: string
}

interface EasingCase {
  name: string
  source: string | null
  easing: Easing
  css: string
  values: number[]
}

const linearCss = readFixture<{ cases: LinearCase[] }>('linear-css.json')
const easing = readFixture<{ times: number[]; cases: EasingCase[] }>('easing.json')

describe('linear-css.json: the CSS the studio writes, byte for byte', () => {
  it('has the 126 cases', () => {
    expect(linearCss.cases).toHaveLength(126)
  })

  it('is written by toCss for every case', () => {
    const misses = linearCss.cases
      .filter((one) => toCss(one.easing) !== one.css)
      .map((one) => one.name)
    expect(misses).toEqual([])
  })
})

describe('easing.json: what the studio recorded', () => {
  it('has the 75 cases of every kind', () => {
    expect(easing.cases).toHaveLength(75)
    expect(new Set(easing.cases.map((one) => one.easing.kind))).toEqual(
      new Set(['bezier', 'steps', 'linear', 'hold', 'spring', 'bounce', 'wiggle', 'overshoot'])
    )
  })

  it('is written by toCss for every case', () => {
    const misses = easing.cases
      .filter((one) => toCss(one.easing) !== one.css)
      .map((one) => one.name)
    expect(misses).toEqual([])
  })

  it('is evaluated to 1e-9 at the 101 recorded times for every case', () => {
    const misses = easing.cases.flatMap((one) =>
      easing.times.flatMap((time, index) => {
        const got = evaluate(one.easing, time)
        return Math.abs(got - (one.values[index] as number)) > 1e-9
          ? [`${one.name} at ${time}`]
          : []
      })
    )
    expect(misses).toEqual([])
  })

  it('is read back from the CSS it came from for the cases that came from text', () => {
    const fromText = easing.cases.filter((one) => one.source !== null)
    expect(fromText).toHaveLength(11)
    for (const one of fromText) {
      expect(fromCss(one.source as string)).toEqual(one.easing)
    }
  })
})
