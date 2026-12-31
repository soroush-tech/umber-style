// The entries that only export the entries of other packages again. Nothing is written for them twice:
// their names are those of the entries they are of. index.test.ts holds each record to the source of its
// entry. See reexports.md.

export interface DocsReexport {
  /** The package name on npm. */
  package: string
  /** The entry of that package, as its `exports` has it, a `*` filled in. */
  entry: string
  /** The import paths its source exports from: documented entries, or other records here. */
  of: readonly string[]
}

// The hooks that have an entry of their own, by platform. A `+` marks one that also exports types of the
// root of motion.
const HOOKS = {
  react: 'useAnimate+ useInView+ useMotionValue+ useSpringValue+ useToggle useTransformValue+',
  vue: 'useAnimate+ useInView+ useMotionValue+ useSpringValue+ useToggle useTransformValue+',
  'react-native':
    'useAnimate useInView useLayoutTransition useMotionValue useScrollProgress useSpringValue ' +
    'useTimelineProgress+ useToggle useTransformValue',
  'react-hybrid':
    'useAnimate useInView useLayoutTransition useMotionValue useScrollProgress useSpringValue ' +
    'useTimelineProgress+ useToggle useTransformValue',
}

type Platform = keyof typeof HOOKS

const platforms = Object.keys(HOOKS) as Platform[]
const hooks = (platform: Platform) =>
  HOOKS[platform].split(' ').map((hook) => ({
    name: hook.replace('+', ''),
    hasMotionTypes: hook.endsWith('+'),
  }))

/** The entries of the package of one platform: its binding, motion, rtl and the prop filter. */
function platformPackage(platform: Platform): DocsReexport[] {
  const name = `${platform}-umber`
  const motion = `@umber-style/motion/${platform}`
  const validator = (target: string) => `@umber-style/is-prop-valid/${target}`
  const of: Record<string, string[]> = {
    '.': [`@umber-style/${platform}`],
    './motion': ['@umber-style/motion'],
    './motion/hooks': [motion],
    './rtl': ['@umber-style/rtl'],
    './is-prop-valid':
      platform === 'react-hybrid'
        ? [validator('react-native'), validator('react')]
        : [validator(platform)],
    // The hybrid binding has a testing entry of its own.
    './testing': [
      platform === 'react-hybrid'
        ? '@umber-style/react-hybrid/testing'
        : '@umber-style/core/testing',
    ],
  }
  if (platform === 'react-native') of['./animated'] = ['@umber-style/react-native/animated']
  for (const { name: hook, hasMotionTypes } of hooks(platform)) {
    const source = hook === 'useLayoutTransition' ? `${motion}/layout` : motion
    of[`./motion/hooks/${hook}`] = hasMotionTypes ? [source, '@umber-style/motion'] : [source]
  }
  return Object.entries(of).map(([entry, targets]) => ({ package: name, entry, of: targets }))
}

/** The paths of `umber-style` under one platform, one to one with the package of the platform. */
function umbrella(platform: Platform): DocsReexport[] {
  return platformPackage(platform).map(({ entry }) => {
    const path = entry === '.' ? '' : entry.slice(1)
    return {
      package: 'umber-style',
      entry: `./${platform}${path}`,
      of: [`${platform}-umber${path}`],
    }
  })
}

export const reexports: readonly DocsReexport[] = [
  ...platforms.flatMap(platformPackage),
  ...platforms.flatMap(umbrella),
]
