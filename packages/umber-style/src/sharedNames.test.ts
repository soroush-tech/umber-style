// @vitest-environment node
// The names that the declarations of `umber-style/react-hybrid` promise, against what each build of the
// entry exports: shared.ts against the web and against React Native, shared.server.ts against the server
// build of the web binding. The lists below are the value names of the declarations; a type test checks
// that each list is the whole of its declaration module, and a run-time test that each name exists.
import { expectTypeOf } from 'vitest'
import * as react from './react'
import * as reactNative from './react-hybrid-native'
import * as reactServer from '../../react/src/index.server'
import { resetForTests } from './testing'

type Shared = typeof import('./shared')
type SharedServer = typeof import('./shared.server')

/** The value names of sharedCommon.ts: what every build of the entry has. */
const commonNames = [
  'Direction',
  'Global',
  'StyleSheet',
  'ThemeProvider',
  'ThemeScript',
  'add',
  'alpha',
  'apply',
  'asIs',
  'at',
  'configure',
  'createCache',
  'css',
  'defineTheme',
  'deg',
  'divide',
  'em',
  'fallback',
  'globalStyles',
  'keyframes',
  'ms',
  'multiply',
  'negate',
  'px',
  'rem',
  's',
  'setNonceSource',
  'state',
  'styled',
  'subtract',
  'themeClass',
  'turn',
  'useStyle',
  'useStyleValue',
  'useTheme',
  'val',
  'variable',
  'when',
  'whenScheme',
  'withStyle',
  'withTheme',
  'createDefaultStyle',
  'createStyle',
  // Client references in server components: the server build exports them, and a client component runs them.
  'CacheProvider',
  'ThemeScope',
  'useMediaQuery',
  'useSwitchTheme',
  'useSelectTheme',
  'useThemeClass',
] as const

/** The name that shared.ts adds: the context, which only a client build has. */
const clientNames = ['ThemeContext'] as const

/** The name that shared.server.ts adds. */
const serverNames = ['readTheme'] as const

type CommonName = (typeof commonNames)[number]
type ClientName = (typeof clientNames)[number]
type ServerName = (typeof serverNames)[number]

describe('the lists of names are the declarations', () => {
  it('shared.ts is the common names and the context', () => {
    expectTypeOf<keyof Shared>().toEqualTypeOf<CommonName | ClientName>()
  })

  it('shared.server.ts is the common names and readTheme', () => {
    expectTypeOf<keyof SharedServer>().toEqualTypeOf<CommonName | ServerName>()
  })
})

describe('every name the declarations promise resolves', () => {
  it('on the web: shared.ts has nothing the web entry lacks', () => {
    expectTypeOf<Exclude<keyof Shared, keyof typeof react>>().toEqualTypeOf<never>()
    for (const name of [...commonNames, ...clientNames]) expect(react).toHaveProperty(name)
  })

  it('on React Native: shared.ts has nothing the React Native entry lacks', () => {
    expectTypeOf<Exclude<keyof Shared, keyof typeof reactNative>>().toEqualTypeOf<never>()
    for (const name of [...commonNames, ...clientNames]) expect(reactNative).toHaveProperty(name)
  })

  it('in server components: shared.server.ts has nothing the server build lacks', () => {
    for (const name of [...commonNames, ...serverNames]) expect(reactServer).toHaveProperty(name)
    expect(reactServer).not.toHaveProperty('ThemeContext')
  })
})

describe('the options of the shared configure and createStyle', () => {
  it('take remBase and lengthKeys, and animated', () => {
    type Options = Parameters<Shared['createStyle']>[1]
    expectTypeOf<NonNullable<Options>['remBase']>().toEqualTypeOf<number | undefined>()
    expectTypeOf<NonNullable<Options>['lengthKeys']>().toEqualTypeOf<
      readonly string[] | undefined
    >()
    type Configured = Parameters<Shared['configure']>[0]
    expectTypeOf<Configured['remBase']>().toEqualTypeOf<number | undefined>()
    expectTypeOf<Configured['lengthKeys']>().toEqualTypeOf<readonly string[] | undefined>()
    expectTypeOf<Configured>().toHaveProperty('animated')
    type ServerConfigured = Parameters<SharedServer['configure']>[0]
    expectTypeOf<ServerConfigured['remBase']>().toEqualTypeOf<number | undefined>()
  })

  it('are read on the web without a complaint: remBase is ignored there', () => {
    resetForTests()
    const options = { remBase: 20, lengthKeys: ['space'] } as never
    expect(() => react.configure(options)).not.toThrow()
    expect(() => react.createStyle({ space: [0, 4] }, options)).not.toThrow()
    resetForTests()
  })
})
