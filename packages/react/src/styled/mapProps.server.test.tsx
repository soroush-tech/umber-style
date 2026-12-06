import { createCache, createEngine, createMemorySheet } from '@umber-style/core'
import { bindEngine } from '../style/createStyle.server'
import { findAll, resolveTree } from '../vitest.resolveTree'
import type { CacheFunction } from '../server/serverContext'

const requestCache: CacheFunction = (make) => {
  let value: ReturnType<typeof make> | undefined
  return () => (value ??= make())
}

function setup() {
  const sheet = createMemorySheet()
  const engine = createEngine(
    { palette: { primary: '#0000ff' } },
    { prefix: 'm', cache: createCache({ prefix: 'm', sheet }) }
  )
  return { ...bindEngine(engine, requestCache), sheet }
}

interface ToneProps {
  tone?: string
  as?: string
  className?: string
}

describe('the mapProps option of styled in the server components build', () => {
  it('gives the mapped props to the function styles, the class name, the element and the attributes', async () => {
    const { styled, sheet } = setup()
    const Box = styled('div', {
      mapProps: ({ tone, ...props }: ToneProps) => ({
        ...props,
        hue: tone === 'warm' ? 'red' : 'blue',
        className: `${props.className ?? ''} mapped`.trim(),
        'data-tone': tone,
      }),
    })<ToneProps & { hue?: string }>(({ hue }) => ({ color: hue }))
    const tree = await resolveTree(<Box tone="warm" className="given" id="b" />)
    const [box] = findAll(tree, 'div')
    expect(Object.keys(box.props).sort()).toEqual(['className', 'data-tone', 'id'])
    expect(box.props.className).toContain('given mapped')
    expect(sheet.rules.join('')).toContain('color:red')
  })

  it('reads `as` from the mapped props, which may set it or remove it', async () => {
    const { styled } = setup()
    const Setting = styled('div', {
      mapProps: (props: ToneProps) => ({ ...props, as: 'section' }),
    })()
    const Removing = styled('div', { mapProps: ({ as: _as, ...props }: ToneProps) => props })()
    const tree = await resolveTree(
      <>
        <Setting />
        <Removing as="a" />
      </>
    )
    expect(findAll(tree, 'section')).toHaveLength(1)
    expect(findAll(tree, 'div')).toHaveLength(1)
    expect(findAll(tree, 'a')).toHaveLength(0)
  })

  it('runs the outer mapProps first, then the inner one, of a component that wraps another', async () => {
    const { styled } = setup()
    const Inner = styled('div', {
      mapProps: (props: { tone?: string; label?: string }) => ({
        ...props,
        'data-result': `${props.tone}!`,
      }),
    })<{ tone?: string; label?: string }>()
    const Outer = styled(Inner, {
      mapProps: ({ label, ...props }: { tone?: string; label?: string }) => ({
        ...props,
        tone: label,
      }),
    })()
    const tree = await resolveTree(<Outer {...{ label: 'warm' }} />)
    expect(findAll(tree, 'div')[0].props['data-result']).toBe('warm!')
  })

  it('has no static for a component that was given none', () => {
    const { styled } = setup()
    expect((styled('div')() as unknown as { _mapProps?: unknown })._mapProps).toBeUndefined()
  })
})
