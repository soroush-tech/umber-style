import { createEngine, type ClassValue, type WebStyleObject } from '@umber-style/core'
import { userEvent } from 'vitest/browser'
import { on } from './trigger'

let count = 0

afterEach(() => {
  document.head.innerHTML = ''
  document.body.innerHTML = ''
})

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/** A button of a component with the style `base`, with `given` as its `style`. */
function mount(base: WebStyleObject, given: object): CSSStyleDeclaration {
  const engine = createEngine({}, { prefix: `keep${++count}` })
  const element = document.createElement('button')
  element.textContent = 'keep'
  element.className = engine.createStyler({}, [base]).getClassName({}, given as ClassValue)
  document.body.appendChild(element)
  return getComputedStyle(element)
}

const base: WebStyleObject = {
  opacity: 0.2,
  color: 'rgb(0, 0, 0)',
  transition: 'color 90ms linear',
  '&:hover': { color: 'rgb(255, 0, 0)' },
}

describe('on() with keep in a real browser', () => {
  it('keeps the transition of the component beside the new one', async () => {
    const style = mount(base, on('hover', { opacity: 1 }, { duration: 80, keep: true }))
    expect(style.transitionProperty).toBe('color, opacity')
    expect(style.transitionDuration).toBe('0.09s, 0.08s')
    await userEvent.hover(document.querySelector('button')!)
    expect(style.transitionProperty).toBe('color, opacity')
    await wait(400)
    expect(Number(style.opacity)).toBe(1)
    expect(style.color).toBe('rgb(255, 0, 0)')
  })

  it('replaces the transition of the component without keep', async () => {
    const style = mount(base, on('hover', { opacity: 1 }, { duration: 80 }))
    expect(style.transitionProperty).toBe('opacity')
    await userEvent.hover(document.querySelector('button')!)
    await wait(300)
    expect(Number(style.opacity)).toBe(1)
  })

  it('gives each state its own duration for one property, and rest the weaker one', async () => {
    const style = mount(base, {
      ...on('hover', { opacity: 0.8 }, { duration: 200, keep: true }),
      ...on('focus', { opacity: 0.4 }, { duration: 80, keep: true }),
    })
    expect(style.transitionDuration).toBe('0.09s, 0.2s')
    await userEvent.tab()
    expect(document.activeElement).toBe(document.querySelector('button'))
    expect(style.transitionDuration).toBe('0.09s, 0.08s')
  })
})
