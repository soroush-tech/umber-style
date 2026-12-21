import type { Rule } from 'eslint'

/** The compiled form of each glob of the `sources` setting, by its text. */
const globs = new Map<string, RegExp>()

/** The pattern of a glob: `*` is any text inside a segment, `**` is any text across segments, `**\/` may be empty. */
function compile(pattern: string): RegExp {
  let regexp = globs.get(pattern)
  if (!regexp) {
    const body = pattern
      .split(/(\*\*\/|\*\*|\*)/)
      .map((part) => {
        if (part === '**/') return '(?:.*/)?'
        if (part === '**') return '.*'
        if (part === '*') return '[^/]*'
        return part.replace(/[.+?^${}()|[\]\\]/g, String.raw`\$&`)
      })
      .join('')
    regexp = new RegExp(`^${body}$`)
    globs.set(pattern, regexp)
  }
  return regexp
}

/** Whether `source` is `listed`: the same text, or a match of it when it holds a `*`. */
function matches(source: string, listed: string): boolean {
  return listed.includes('*') ? compile(listed).test(source) : source === listed
}

/** The array of strings that `settings['umber-style'][key]` holds: anything else, an entry that is not a string included, is left out. */
function listedStrings(context: Rule.RuleContext, key: 'sources' | 'realParts'): string[] {
  const setting = (
    context.settings as
      | Record<string, Partial<Record<'sources' | 'realParts', unknown>> | undefined>
      | undefined
  )?.['umber-style']
  const listed = setting?.[key]
  return Array.isArray(listed) ? listed.filter((each) => typeof each === 'string') : []
}

/**
 * The `sources` of `settings['umber-style']`: the modules to treat as UmberStyle besides its own
 * packages. Anything that is not an array of strings is left out, a setting of another shape included.
 */
export function listedSources(context: Rule.RuleContext): string[] {
  return listedStrings(context, 'sources')
}

/**
 * The `realParts` of `settings['umber-style']`: the top-level parts of the theme whose real values a
 * style function reads (`asIs` or `val` in the theme), besides `breakpoints` and `components`. Read as `sources` is.
 */
export function listedRealParts(context: Rule.RuleContext): string[] {
  return listedStrings(context, 'realParts')
}

/**
 * Whether an import source is UmberStyle's: `umber-style`, one of its subpaths, a package of the
 * `@umber-style` scope, or a module in `listed` (the `sources` setting): a package name, a path as it
 * is written in the import, or a glob of either. The rules match only what is imported from such a source.
 */
export function isUmberSource(source: string, listed: readonly string[] = []): boolean {
  return (
    source === 'umber-style' ||
    source.startsWith('umber-style/') ||
    source.startsWith('@umber-style/') ||
    listed.some((each) => matches(source, each))
  )
}
