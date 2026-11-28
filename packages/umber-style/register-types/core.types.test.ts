import { expectTypeOf } from 'vitest'
import type { Register, ResolvedTheme, Theme } from '@umber-style/core'
import type { IsExpected } from './check'

declare const theme: ResolvedTheme
declare const bound: ResolvedTheme<Theme>

expectTypeOf<IsExpected<typeof theme>>().toEqualTypeOf<true>()
expectTypeOf<IsExpected<typeof bound>>().toEqualTypeOf<true>()
expectTypeOf(theme.palette.primary).toBeString()
expectTypeOf<Register>().not.toBeAny()

// @ts-expect-error a key that only one theme has, or none
expectTypeOf(theme.onlyDark).toBeString()
