import { createApp, h, type Component } from 'vue'
import { createCache, createMemorySheet } from '@umber-style/core'
import { createStyle } from './createStyle'

function setup() {
  const sheet = createMemorySheet()
  const style = createStyle(
    { palette: { primary: '#0000ff' } },
    { prefix: 'm', cache: createCache({ prefix: 'm', sheet }) }
  )
  return { ...style, sheet }
}

function mount(component: Component) {
  const element = document.createElement('div')
  createApp(component).mount(element)
  return element
}

type Attrs = Record<string, unknown>

describe('the mapProps option of styled', () => {
  it('gives the mapped attributes to the function styles, class, style, as and the element', () => {
    const { styled, sheet } = setup()
    const Box = styled('div', {
      mapProps: ({ tone, ...attrs }: Attrs) => ({
        ...attrs,
        hue: tone === 'warm' ? 'red' : 'blue',
        class: 'mapped',
        style: { margin: 3 },
        as: 'section',
        'data-tone': tone,
      }),
    })(({ hue }: Attrs) => ({ color: hue as string }))
    const element = mount(() => h(Box, { tone: 'warm', id: 'b' }))
    const box = element.firstElementChild as Element
    expect(box.tagName).toBe('SECTION')
    expect(box.getAttributeNames().sort()).toEqual(['class', 'data-tone', 'hue', 'id'])
    expect(box.className).toContain('mapped')
    const css = sheet.rules.join('')
    expect(css).toContain('color:red')
    expect(css).toContain('margin:3')
  })

  it('reads `as` from the mapped attributes, which may remove it', () => {
    const { styled } = setup()
    const Box = styled('div', { mapProps: ({ as: _as, ...attrs }: Attrs) => attrs })()
    const element = mount(() => h(Box, { as: 'a' }))
    expect(element.querySelector('div')).not.toBeNull()
    expect(element.querySelector('a')).toBeNull()
  })

  it('runs the outer mapProps first, then the inner one, of a component that wraps another', () => {
    const { styled } = setup()
    const calls: string[] = []
    const Inner = styled('div', {
      mapProps: (attrs: Attrs) => {
        calls.push('inner')
        return { ...attrs, 'data-result': `${attrs.tone}!` }
      },
    })()
    const Outer = styled(Inner, {
      mapProps: ({ label, ...attrs }: Attrs) => {
        calls.push('outer')
        return { ...attrs, tone: label }
      },
    })()
    const element = mount(() => h(Outer, { label: 'warm' }))
    expect((element.firstElementChild as Element).getAttribute('data-result')).toBe('warm!')
    expect(calls).toEqual(['outer', 'inner'])
  })

  it('has no static for a component that was given none', () => {
    const { styled } = setup()
    expect((styled('div')() as unknown as { _mapProps?: unknown })._mapProps).toBeUndefined()
  })
})
