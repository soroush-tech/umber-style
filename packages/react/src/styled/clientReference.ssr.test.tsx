// @vitest-environment node
// styled() over a client component in a server file (#376). One process makes the server components
// and the first HTML, so both builds are here; the browser is a style of its own, made after them.
import { createCache } from '@umber-style/core'
import { resetForTests } from '@umber-style/core/testing'
import { renderToString } from 'react-dom/server'
import { beforeEach, describe, expect, it } from 'vitest'
import { createStyle } from '../style/createStyle'
import { createStyle as createServerStyleOf } from '../style/createStyle.server'
import { createDefaultStyle } from '../style/defaultStyle'
import { createDefaultStyle as createServerStyle } from '../style/defaultStyle.server'
import type { DefaultStyleOptions } from '../types'

/** The class attribute of the one button in `html`. */
const readClass = (html: string) => /<button class="([^"]*)"/.exec(html)?.[1]

/** The options of `createStyle` or `configure`, made anew by each module that gives them. */
type MakeOptions = () => DefaultStyleOptions

/** The styles of the two builds of one server, and of the browser, which runs the client build only. */
interface Sides {
  server: () => ReturnType<typeof createServerStyle>
  client: () => ReturnType<typeof createDefaultStyle>
}

/** The default style of each build, each configured with `options`. */
const configured = (options: MakeOptions): Sides => ({
  server: () => {
    const style = createServerStyle()
    style.configure(options())
    return style
  },
  client: () => {
    const style = createDefaultStyle()
    style.configure(options())
    return style
  },
})

/**
 * `styled(Button)` of a server file: the classes of the button in the first HTML, where the server
 * components build and the client build run in one process, and in the browser; the class that the
 * server file gave the button, and the CSS that the server components build sent for it.
 */
function renderBothSides({ server, client }: Sides) {
  const makeButton = (style: ReturnType<typeof createDefaultStyle>) =>
    style.styled('button', { name: 'Button' })({ fontSize: 20 })

  // What React sends to the browser for the element of the client component: its props.
  let sent = ''
  const Reference = Object.assign(
    ({ className }: { className?: string }) => {
      sent = className as string
      return null
    },
    { $$typeof: Symbol.for('react.client.reference') }
  )
  const serverStyle = server()
  const ssr = client()
  const Wide = serverStyle.styled(Reference)({ fontSize: 13 })
  const css = renderToString(<Wide />)

  const SsrButton = makeButton(ssr)
  const first = readClass(renderToString(<SsrButton className={sent} />))

  resetForTests()
  const BrowserButton = makeButton(client())
  const hydrated = readClass(renderToString(<BrowserButton className={sent} />))

  return { first, hydrated, sent, css, selector: `${Wide}` }
}

describe('styled() over a client component in a server file', () => {
  beforeEach(() => {
    resetForTests()
  })

  it.each<[string, Sides, string?]>([
    [
      'no configure',
      { server: () => createServerStyle(), client: () => createDefaultStyle() },
      'css',
    ],
    ['configure with no cache', configured(() => ({ prefix: 'x' }))],
    ['configure with a cache', configured(() => ({ cache: createCache({ prefix: 'x' }) }))],
    [
      'createStyle',
      {
        server: () => createServerStyleOf({}, { prefix: 'x' }) as never,
        client: () => createStyle({}, { prefix: 'x' }) as never,
      },
    ],
  ])(
    'gives one class on both sides, which wins over the component: %s',
    (_, sides, prefix = 'x') => {
      const { first, hydrated, sent, css, selector } = renderBothSides(sides)
      expect(first).toMatch(
        new RegExp(`^${prefix}-button-root-\\w+ ${prefix}-\\w+ ${prefix}-\\w+$`)
      )
      expect(first).toBe(hydrated)
      const [own, over] = sent.split(' ')
      expect(first).toContain(sent)
      expect(css).toContain(`@layer ${prefix}-components{.${own}{font-size:13px;}}`)
      expect(css).toContain(`@layer ${prefix}-overrides{.${over}{font-size:13px;}}`)
      // The component as a selector still matches the element.
      expect(selector).toBe(`.${own}`)
    }
  )

  it('leaves the class of the wrapper as it is with layers off, where the order of the rules decides', () => {
    const { first, hydrated, sent, css } = renderBothSides(
      configured(() => ({ prefix: 'x', hasLayers: false }))
    )
    expect(first).toBe(hydrated)
    expect(sent).toMatch(/^x-\w+$/)
    expect(css).toContain(`.${sent}{font-size:13px;}`)
    expect(css).not.toContain('@layer')
  })

  it('adds one class of the styles, the functions and what the server file gives the wrapper', () => {
    const server = createServerStyle()
    server.configure({ prefix: 'x' })
    let sent = ''
    const Reference = Object.assign(
      ({ className }: { className?: string }) => {
        sent = className as string
        return null
      },
      { $$typeof: Symbol.for('react.client.reference') }
    )
    const Wide = server.styled(Reference, { name: 'Wide', target: 'wide' })(
      { fontSize: 13 },
      (props: { tone?: string }) => ({ color: props.tone })
    )
    // Styled again in the server file, the component is still over the client one.
    const Wider = server.styled(Wide)({ width: 100 })
    const css = renderToString(<Wider {...{ tone: 'red' }} className="plain" style={{ top: 1 }} />)

    // The class that is not the engine's, the classes of the wrapper, the one added and the target.
    const names = sent.split(' ')
    expect(names).toContain('plain')
    expect(names.at(-1)).toBe('wide')
    expect(names.filter((name) => name === 'plain')).toHaveLength(1)
    expect(css).toContain(
      `@layer x-overrides{.${names.at(-2)}{font-size:13px;color:red;width:100px;top:1px;}}`
    )
  })

  it('adds no class where the wrapper has none of its own', () => {
    const server = createServerStyle()
    server.configure({ prefix: 'x' })
    const received: (string | undefined)[] = []
    const Reference = Object.assign(
      ({ className }: { className?: string }) => {
        received.push(className)
        return null
      },
      { $$typeof: Symbol.for('react.client.reference') }
    )
    const Plain = server.styled(Reference)()
    renderToString(<Plain />)
    renderToString(<Plain className="plain" />)
    renderToString(<Plain style={server.StyleSheet.create({ top: { top: 1 } }).top} />)

    expect(received.slice(0, 2)).toEqual([undefined, 'plain'])
    expect(received[2]).toMatch(/^x-[\w-]+$/)
  })

  it('leaves the class of a wrapper over a tag in the components layer', () => {
    const server = createServerStyle()
    server.configure({ prefix: 'x' })
    const Box = server.styled('div')({ fontSize: 13 })
    expect(renderToString(<Box />)).toContain('@layer x-components{')
  })
})
