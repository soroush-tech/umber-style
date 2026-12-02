import type { ElementType } from 'react'
import { createLazyStyled, withTagShorthands } from '@umber-style/core/internal'
import type { Styled, StyledOptions, Theme, ThemeRefs } from '../types'

/**
 * The `styled` of a default style, of either build: the component it makes is a stand-in that makes the
 * real one (`readStyled()(tag, options)(...args)`, over the engine) when it first renders, or when
 * another module reads what styling it again needs. So a module that defines components binds nothing,
 * and `configure` can run after it. `readVersion` changes when the default style is bound again, and the
 * real components are made again for the new one.
 */
export function createDefaultStyled(
  readStyled: () => Styled<ThemeRefs<Theme>>,
  readVersion: () => number
): Styled<ThemeRefs<Theme>> {
  const styled =
    (tag: ElementType, options?: StyledOptions) =>
    (...args: unknown[]) =>
      createLazyStyled(
        () =>
          (readStyled()(tag, options) as (...styles: unknown[]) => (props: object) => unknown)(
            ...args
          ),
        { tag, options, args },
        readVersion
      )
  return withTagShorthands(styled) as unknown as Styled<ThemeRefs<Theme>>
}
