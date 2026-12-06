import { createEngine } from './createEngine'
import {
  addTarget,
  composeMapProps,
  forwardProps,
  isStyledTag,
  joinTargets,
  prepareStyled,
  type StyledMarks,
} from './styledParts'

const engine = createEngine({ space: 1 })

describe('isStyledTag', () => {
  it('is true for a function that has _styles, and false for a tag, a plain function and a non-function', () => {
    const styled = Object.assign(() => null, { _styles: [] })
    expect(isStyledTag(styled)).toBe(true)
    expect(isStyledTag(() => null)).toBe(false)
    expect(isStyledTag('div')).toBe(false)
    expect(isStyledTag({ _styles: [] })).toBe(false)
  })
})

describe('composeMapProps', () => {
  const outer = (props: { n: string }) => ({ n: `${props.n}o` })
  const inner = (props: { n: string }) => ({ n: `${props.n}i` })

  it('gives undefined for neither, and the function itself for one', () => {
    expect(composeMapProps(undefined, undefined)).toBeUndefined()
    expect(composeMapProps(outer, undefined)).toBe(outer)
    expect(composeMapProps(undefined, inner)).toBe(inner)
  })

  it('runs the outer one first, then the inner one on what it gave', () => {
    const both = composeMapProps(outer, inner) as (props: { n: string }) => object
    expect(both({ n: '' })).toEqual({ n: 'oi' })
  })
})

describe('joinTargets', () => {
  it('joins the inner target and the own one, and gives undefined for neither', () => {
    expect(joinTargets('a', 'b')).toBe('a b')
    expect(joinTargets('a', undefined)).toBe('a')
    expect(joinTargets(undefined, 'b')).toBe('b')
    expect(joinTargets(undefined, undefined)).toBeUndefined()
    expect(joinTargets('', '')).toBeUndefined()
  })
})

describe('addTarget', () => {
  it('puts the target after the class, or alone where there is no class', () => {
    expect(addTarget('css-a', 'mine')).toBe('css-a mine')
    expect(addTarget('', 'mine')).toBe('mine')
  })

  it('leaves the class as it is without a target', () => {
    expect(addTarget('css-a', undefined)).toBe('css-a')
    expect(addTarget('', undefined)).toBe('')
  })
})

describe('forwardProps', () => {
  const props = { id: 'x', as: 'a', theme: {}, className: 'c', class: 'k', style: {}, onClick: 1 }

  it('leaves out theme, style, the class attribute asked for, and as where it replaces the base', () => {
    expect(forwardProps(props, undefined, true, 'className')).toEqual({
      id: 'x',
      class: 'k',
      onClick: 1,
    })
    expect(forwardProps(props, undefined, false, 'class')).toEqual({
      id: 'x',
      as: 'a',
      className: 'c',
      onClick: 1,
    })
  })

  it('lets through only what the filter does', () => {
    const filter = (name: string) => name !== 'onClick'
    expect(forwardProps(props, filter, true, 'className')).toEqual({ id: 'x', class: 'k' })
  })
})

describe('prepareStyled', () => {
  const options = { label: 'x' }

  it('gives the tag, the styler and the statics of a styled component of a tag', () => {
    const styles = [{ margin: 1 }]
    const { baseTag, shouldForward, target, styler, statics } = prepareStyled(
      engine,
      'div',
      { ...options, target: 'mine' },
      styles
    )
    expect(baseTag).toBe('div')
    expect(shouldForward).toBeUndefined()
    expect(target).toBe('mine')
    expect(statics).toMatchObject({
      _styles: styler.styles,
      _tag: 'div',
      _shouldForwardProp: undefined,
      _target: 'mine',
    })
    expect(statics.toString()).toBe('.mine')
  })

  it('takes the tag, the filter, the target and the styles of the component it wraps', () => {
    const filter = (name: string) => name === 'id'
    const inner = prepareStyled(engine, 'div', { shouldForwardProp: filter, target: 'a' }, [
      { margin: 1 },
    ])
    const wrapped = Object.assign(() => null, inner.statics) as StyledMarks<unknown> & (() => null)
    const outer = prepareStyled(engine, wrapped, { target: 'b' }, [{ padding: 1 }])
    expect(outer.baseTag).toBe('div')
    expect(outer.shouldForward).toBe(filter)
    expect(outer.target).toBe('a b')
    expect(outer.styler.styles).toHaveLength(2)
    expect(
      prepareStyled(engine, wrapped, { shouldForwardProp: () => true }, []).shouldForward
    ).not.toBe(filter)
  })

  it('composes the mapProps of the options (first) and of the component it wraps, and carries it as a static', () => {
    const outer = (props: { n: string }) => ({ n: `${props.n}o` })
    const inner = (props: { n: string }) => ({ n: `${props.n}i` })
    const base = prepareStyled(engine, 'div', { mapProps: inner }, [])
    expect(base.mapProps).toBe(inner)
    expect(base.statics._mapProps).toBe(inner)
    expect(prepareStyled(engine, 'div', {}, []).mapProps).toBeUndefined()
    const wrapped = Object.assign(() => null, base.statics) as StyledMarks<unknown> & (() => null)
    expect(prepareStyled(engine, wrapped, {}, []).mapProps).toBe(inner)
    const both = prepareStyled(engine, wrapped, { mapProps: outer }, [])
    expect((both.mapProps as (props: { n: string }) => object)({ n: '' })).toEqual({ n: 'oi' })
    expect(both.statics._mapProps).toBe(both.mapProps)
  })

  it('gives the styler of the engine for its own cache, and one made once for another cache', () => {
    const { styler, readStyler } = prepareStyled(engine, 'div', {}, [{ margin: 1 }])
    expect(readStyler(engine)).toBe(styler)
    const local = engine.withCache(createEngine({}).cache)
    expect(local).not.toBe(engine)
    const own = readStyler(local)
    expect(own).not.toBe(styler)
    expect(readStyler(local)).toBe(own)
  })
})
