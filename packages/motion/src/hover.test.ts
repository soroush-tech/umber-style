// @vitest-environment jsdom
import { hover, type HoverStart } from './hover'
import { scope } from './scope'

/** A pointer event of `type` from a pointer of `pointerType`. */
function pointer(type: string, pointerType: string): PointerEvent {
  return new PointerEvent(type, { pointerType })
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('hover', () => {
  it('calls start on enter and the function it returned on leave', () => {
    const element = document.createElement('div')
    const end = vi.fn()
    const start = vi.fn(() => end)
    hover(element, start)
    const enter = pointer('pointerenter', 'mouse')
    element.dispatchEvent(enter)
    expect(start).toHaveBeenCalledWith(element, enter)
    expect(end).not.toHaveBeenCalled()
    const leave = pointer('pointerleave', 'mouse')
    element.dispatchEvent(leave)
    expect(end).toHaveBeenCalledWith(element, leave)
    element.dispatchEvent(pointer('pointerleave', 'mouse'))
    expect(end).toHaveBeenCalledTimes(1)
  })

  it('takes a start that returns nothing, and one hover at a time', () => {
    const element = document.createElement('div')
    const start = vi.fn()
    hover(element, start)
    element.dispatchEvent(pointer('pointerenter', 'pen'))
    element.dispatchEvent(pointer('pointerenter', 'pen'))
    element.dispatchEvent(pointer('pointerleave', 'pen'))
    element.dispatchEvent(pointer('pointerenter', 'pen'))
    expect(start).toHaveBeenCalledTimes(2)
  })

  it('ignores touch pointers', () => {
    const element = document.createElement('div')
    const end = vi.fn()
    const start = vi.fn(() => end)
    hover(element, start)
    element.dispatchEvent(pointer('pointerenter', 'touch'))
    expect(start).not.toHaveBeenCalled()
    element.dispatchEvent(pointer('pointerenter', 'mouse'))
    element.dispatchEvent(pointer('pointerleave', 'touch'))
    expect(end).not.toHaveBeenCalled()
  })

  it('stops listening with its cleanup and with its scope', () => {
    const element = document.createElement('div')
    const start = vi.fn()
    hover(element, start)()
    const stopScope = scope(() => {
      hover(element, start)
    })
    stopScope()
    element.dispatchEvent(pointer('pointerenter', 'mouse'))
    expect(start).not.toHaveBeenCalled()
  })
})

describe('the types of hover', () => {
  it('give the functions the type of the element', () => {
    const card = document.createElement('div')
    const stop = hover(card, (element) => {
      expectTypeOf(element).toEqualTypeOf<HTMLDivElement>()
      return (left) => expectTypeOf(left).toEqualTypeOf<HTMLDivElement>()
    })
    const loose: HoverStart = (element) => {
      expectTypeOf(element).toEqualTypeOf<Element>()
    }
    hover(card, loose)()
    const narrow: HoverStart<HTMLInputElement> = () => {}
    // @ts-expect-error: a div is not the input that the function takes
    hover(card, narrow)()
    stop()
  })
})
