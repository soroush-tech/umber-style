// @vitest-environment node
// A base that `withUmber` compiled, rendered by the server build of the React binding: looking for the
// browser effects of its styles must not make the cache write its rule.
import { type Cache, markValue } from '@umber-style/core'
import { createSheetEntry } from '@umber-style/core/internal'
import { createElement, type ReactNode } from 'react'
import { renderToString } from 'react-dom/server'
import { createDefaultStyle } from '../style/defaultStyle.server'
import { createPlanStamp } from '../../../compiler/src/basePlan'
import { createEffectFinder, REMEMBERED_LIMIT } from './browserEffects.server'

const Starter = () => createElement('i', { 'data-starter': true })

const ENTER = markValue(
  'test-enter',
  { trigger: '--a play-once' },
  {
    name: 'test-enter',
    browserEffect: Starter,
    declaration: (property, value) => [
      property,
      (value as unknown as { values: { trigger: string } }).values.trigger,
    ],
  }
)

const WITH = { color: 'red', animationTrigger: ENTER as unknown as string }
const WITHOUT = { color: 'blue' }

afterEach(() => {
  delete (globalThis as unknown as Record<symbol, unknown>)[Symbol.for('umber-style.linked')]
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('a linked base and the browser effects', () => {
  it.each([
    ['with', WITH, true],
    ['without', WITHOUT, false],
    ['with a props class and', WITH, true],
    ['with a props class and without', WITHOUT, false],
  ])('writes no rule for an object base %s an enter value', async (name, styles, hasEffect) => {
    const list = name.startsWith('with a props') ? [styles, () => ({ margin: 0 })] : [styles]
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubGlobal('document', undefined)
    const load = async () => {
      vi.resetModules()
      return import('../../../compiler/src/runtime')
    }
    const options = (plugins: never[]) => ({ prefix: 'app', serverTheme: {} as never, plugins })
    const naming = createDefaultStyle()
    naming.configure(options([(await load()).compiled() as never]))
    const className = naming.getEngine().css(styles)

    const { compiled, registerLinked, withPlan } = await load()
    registerLinked([className], [], [])
    const style = createDefaultStyle()
    style.configure(options([compiled() as never]))
    const { cache } = style.getEngine()
    const Card = withPlan(
      style.styled('div')(...(list as [typeof styles])),
      createPlanStamp(cache) as string,
      className,
      list.length > 1 ? 1 : undefined
    )

    const html = renderToString(<Card />)
    expect(html).toContain(`class="${className}`)
    expect(html.includes('data-starter')).toBe(hasEffect)
    expect(cache.getRules(className)).toEqual([])
    expect(html).not.toContain(`.${className}{`)
  })
})

describe('where a browser effect is found', () => {
  const render = (make: (style: ReturnType<typeof createDefaultStyle>) => ReactNode) => {
    const style = createDefaultStyle()
    style.configure({ prefix: 'app', serverTheme: {} as never })
    return renderToString(make(style)).includes('data-starter')
  }

  it.each<[string, (style: ReturnType<typeof createDefaultStyle>) => ReactNode]>([
    [
      'a nested block',
      ({ styled }) => {
        const Box = styled('div')({ '@media print': { '& span': WITH } })
        return <Box />
      },
    ],
    [
      'a sheet entry in the list',
      ({ styled, StyleSheet }) => {
        const Box = styled('div')(StyleSheet.create({ a: WITH }).a)
        return <Box />
      },
    ],
    [
      'what a function returns',
      ({ styled }) => {
        const Box = styled('div')({ margin: 0 }, () => WITH)
        return <Box />
      },
    ],
    [
      'a list among the styles',
      ({ styled }) => {
        const Box = styled('div')({ margin: 0 }, [WITH])
        return <Box />
      },
    ],
    [
      'the class of a style given as a class name',
      ({ styled, getEngine }) => {
        const Box = styled('div')(getEngine().css(WITH) as never)
        return <Box />
      },
    ],
    [
      'an entry that is only a class name',
      ({ styled, getEngine }) => {
        const Box = styled('div')(createSheetEntry(getEngine().css(WITH)))
        return <Box />
      },
    ],
    [
      'the className prop',
      ({ styled, getEngine }) => {
        const Box = styled('div')({ margin: 0 })
        return <Box className={getEngine().css(WITH)} />
      },
    ],
    [
      'what mapProps adds',
      ({ styled }) => {
        const Box = styled('div', { mapProps: (props: object) => ({ ...props, style: WITH }) })({
          margin: 0,
        })
        return <Box />
      },
    ],
    [
      'the style prop',
      ({ styled }) => {
        const Box = styled('div')({ margin: 0 })
        return <Box style={WITH} />
      },
    ],
    [
      'a wrapped component',
      ({ styled }) => {
        const Box = styled(styled('div')(WITH))({ margin: 0 })
        return <Box />
      },
    ],
  ])('%s', (_, make) => {
    expect(render(make)).toBe(true)
  })

  // Why each element has its own: a client component need not show all that it is given, and the one
  // starter of a request could be in the part that it leaves out.
  it('is rendered with the second element of a component that shows only that one', () => {
    const SecondOnly = ({ second }: { first: ReactNode; second: ReactNode }) => <>{second}</>
    expect(
      render(({ styled }) => {
        const Box = styled('div')(WITH)
        return <SecondOnly first={<Box />} second={<Box />} />
      })
    ).toBe(true)
  })

  it('renders nothing for styles with none', () => {
    const plain = markValue('test-plain', { value: 'none' })
    expect(
      render(({ styled, getEngine }) => {
        // A class that has rules and no registered style, as a theme class has.
        getEngine().cache.insertOnce('raw', ['.raw{margin:0;}'])
        const Box = styled('div')(WITHOUT, { animationName: plain as unknown as string }, () => ({
          margin: 0,
        }))
        return <Box style={{ top: 0 }} className="x raw" />
      })
    ).toBe(false)
  })
})

describe('createEffectFinder', () => {
  const OTHER = () => null

  /** A cache with rules and a style for each class of `styles`, which counts the reads of a style. */
  function fakeCache(styles: Record<string, object>) {
    const registered = new Map(Object.entries(styles))
    const read = vi.spyOn(registered, 'get')
    const cache = { registered, getRules: (name: string) => (registered.has(name) ? ['rule'] : []) }
    return { cache: cache as unknown as Cache, read }
  }

  const otherEffect = markValue(
    'test-other',
    {},
    {
      name: 'test-other',
      browserEffect: OTHER,
      declaration: () => undefined,
    }
  )

  it('gives each effect once, those of the list and those of the classes', () => {
    const { cache } = fakeCache({ a: WITH, b: { animationName: otherEffect }, c: WITH })
    const find = createEffectFinder(cache, [WITH as never])
    expect(find(undefined)).toEqual([Starter])
    expect(find('a b c unknown')).toEqual([Starter, OTHER])
  })

  it('remembers a class string it has seen, up to a limit', () => {
    const { cache, read } = fakeCache({ a: WITH })
    const find = createEffectFinder(cache, [])
    const first = find('a')
    expect(find('a')).toBe(first)
    for (let index = 0; index < REMEMBERED_LIMIT; index++) find(`a x${index}`)
    // Forgotten with its class, so the class is read once more, and once only.
    expect(find('a')).not.toBe(first)
    expect(find('a')).toEqual([Starter])
    expect(read).toHaveBeenCalledTimes(2)
  })
})
