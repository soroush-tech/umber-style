// @vitest-environment node
import { existsSync, readFileSync } from 'node:fs'
import { basename, dirname, extname, join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const SOURCE = dirname(fileURLToPath(import.meta.url))
const IMPORT_PATTERN = /(?:from|import)\s+'(\.[^']*)'/g
const HOOK_PATTERN =
  /\b(useContext|useState|useMemo|useEffect|useRef|useInsertionEffect|createContext)\b/
const CLIENT_DIRECTIVE = "'use client'"

/** The file a relative import points to. */
function resolveImport(from: string, specifier: string): string {
  const base = join(dirname(from), specifier)
  return [`${base}.ts`, `${base}.tsx`, join(base, 'index.ts')].find((path) =>
    existsSync(path)
  ) as string
}

/** The name of `file` in the source folder. */
const nameOf = (file: string) => file.slice(SOURCE.length + 1).replaceAll(sep, '/')

/**
 * Every file that `entry` imports, directly or not, with its text, and the client components it reaches:
 * a `'use client'` file is not run by the server build (its import is a reference to the component, which
 * React sends to the browser), so it is listed apart and what it imports is not followed.
 */
function walkImports(entry: string) {
  const files = new Map<string, string>()
  const references = new Map<string, string>()
  const queue = [entry]
  while (queue.length > 0) {
    const file = queue.pop() as string
    if (files.has(file) || references.has(file)) continue
    const text = readFileSync(file, 'utf8')
    if (text.startsWith(CLIENT_DIRECTIVE)) {
      references.set(file, text)
      continue
    }
    files.set(file, text)
    for (const [, specifier] of text.matchAll(IMPORT_PATTERN)) {
      queue.push(resolveImport(file, specifier))
    }
  }
  return { files, references }
}

describe('the server build', () => {
  const { files, references } = walkImports(join(SOURCE, 'index.server.ts'))

  it('reaches the files of the server build, and no more', () => {
    expect([...files.keys()].map(nameOf).sort()).toEqual([
      'cache/index.server.ts',
      'global/Global.server.ts',
      'global/index.server.ts',
      'hooks/index.server.ts',
      'hooks/useStyleValue.server.ts',
      'index.server.ts',
      'optionTypes.ts',
      'script/ThemeScript.tsx',
      'script/index.server.ts',
      'server/index.server.ts',
      'server/inlineStyles.server.ts',
      'server/serverContext.ts',
      'server/styleElements.ts',
      'style/createStyle.server.ts',
      'style/createWrappers.ts',
      'style/defaultStyle.server.ts',
      'style/defaultStyled.ts',
      'style/index.server.ts',
      'styled/Direction.ts',
      'styled/browserEffects.server.ts',
      'styled/index.server.ts',
      'styled/styled.server.ts',
      'styled/styledParts.ts',
      'styledTypes.ts',
      'theme/ThemeProvider.server.ts',
      'theme/index.server.ts',
      'theme/plainTheme.ts',
      'themeTypes.ts',
      'types.ts',
      'wholeStyleTypes.ts',
    ])
  })

  it('reaches seven client modules, by reference: the browser parts of Global, of ThemeProvider and of the styles of a request under a nonce source, and the six hooks and components the build exports as client references', () => {
    expect([...references.keys()].map(nameOf).sort()).toEqual([
      'cache/CacheProvider.tsx',
      'global/GlobalRelease.ts',
      'hooks/useMediaQuery.ts',
      'hooks/useSwitchTheme.ts',
      'server/NonceStyles.tsx',
      'theme/DefaultThemeScope.tsx',
      'theme/ProviderScope.tsx',
    ])
  })

  it('calls no hook, makes no context, and imports nothing of the client build', () => {
    for (const [file, text] of files) {
      expect(text, file).not.toMatch(HOOK_PATTERN)
      expect(text, file).not.toMatch(/ThemeValue/)
    }
  })

  it('does not import the client files of the package', () => {
    const client = ['createStyle', 'defaultStyle', 'styled', 'ThemeProvider', 'Global', 'index']
    for (const [file, text] of files) {
      for (const [, specifier] of text.matchAll(IMPORT_PATTERN)) {
        const target = basename(
          resolveImport(file, specifier),
          extname(resolveImport(file, specifier))
        )
        expect(client, `${file}: ${specifier}`).not.toContain(target)
      }
    }
  })
})
