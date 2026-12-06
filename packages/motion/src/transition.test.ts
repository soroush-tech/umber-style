import { transition, transitions } from './transition'

describe('transition', () => {
  it('writes the property, the duration in milliseconds and the easing', () => {
    expect(transition({ property: 'opacity', duration: 300, easing: 'ease-out' })).toEqual({
      transition: 'opacity 300ms ease-out',
    })
  })

  it('defaults the property to all and the easing to ease', () => {
    expect(transition({ duration: 150 })).toEqual({ transition: 'all 150ms ease' })
  })

  it('writes the delay only when it is not 0', () => {
    expect(transition({ property: 'color', duration: 100, delay: 0 }).transition).toBe(
      'color 100ms ease'
    )
    expect(transition({ property: 'color', duration: 100, delay: 50 }).transition).toBe(
      'color 100ms ease 50ms'
    )
  })

  it('writes allow-discrete after the delay, and nothing for normal', () => {
    expect(
      transition({ property: 'display', duration: 200, behavior: 'allow-discrete' }).transition
    ).toBe('display 200ms ease allow-discrete')
    expect(
      transition({ property: 'display', duration: 200, delay: 20, behavior: 'allow-discrete' })
        .transition
    ).toBe('display 200ms ease 20ms allow-discrete')
    expect(transition({ property: 'display', duration: 200, behavior: 'normal' }).transition).toBe(
      'display 200ms ease'
    )
  })

  it('leaves a token as text, for the duration and the delay', () => {
    expect(
      transition({ property: 'opacity', duration: 'var(--fast)', delay: 'var(--wait)' }).transition
    ).toBe('opacity var(--fast) ease var(--wait)')
  })
})

describe('transitions', () => {
  it('joins the transitions into one list', () => {
    expect(
      transitions([
        transition({ property: 'opacity', duration: 200 }),
        transition({ property: 'transform', duration: 300, delay: 100 }),
      ])
    ).toEqual({ transition: 'opacity 200ms ease, transform 300ms ease 100ms' })
  })

  it('keeps one transition as it is', () => {
    expect(transitions([transition({ duration: 1 })])).toEqual({ transition: 'all 1ms ease' })
  })
})
