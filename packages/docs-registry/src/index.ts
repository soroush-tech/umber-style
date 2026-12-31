// The registry of the reference pages: for each public API its package, entry, name, route and two
// files. The docs site is built from it (#8); index.test.ts checks it against the disk and the
// exports of each package. See index.md.

export interface DocsPage {
  /** The package name on npm. */
  package: string
  /** `<Name>` of the two files. */
  name: string
  /** The import path of the page, without the scope. */
  route: string
  /** The reference, from the root of the repository. */
  docs: string
  /** The page with the live demos, from the root of the repository. */
  demo: string
  /** Whether the demo page has a demo that runs in a web page. */
  isLive: boolean
  /** The names the page documents, by the entry of the package that exports them. */
  exports: Record<string, readonly string[]>
}

export interface DocsApi {
  package: string
  entry: string
  name: string
  route: string
  docs: string
  demo: string
}

/** A page of a package: `entry` is given for a page whose route is an entry of its own. */
function page(
  folder: string,
  name: string,
  exports: DocsPage['exports'],
  { entry = name, isLive = true }: { entry?: string; isLive?: boolean } = {}
): DocsPage {
  const file = `packages/${folder}/src/${name}`
  return {
    package: `@umber-style/${folder}`,
    name,
    route: `/${folder}/${entry}/`,
    docs: `${file}.docs.md`,
    demo: `${file}.demo.mdx`,
    isLive,
    exports,
  }
}

export const pages: readonly DocsPage[] = [
  page('motion', 'spring', {
    '.': [
      'cubicBezier',
      'steps',
      'linear',
      'hold',
      'spring',
      'bounce',
      'wiggle',
      'overshoot',
      'toCss',
      'fromCss',
      'BezierEasing',
      'BounceEasing',
      'Easing',
      'HoldEasing',
      'LinearEasing',
      'LinearPoint',
      'LinearStopInput',
      'OvershootEasing',
      'PhysicsEasing',
      'SpringEasing',
      'StepPosition',
      'StepsEasing',
      'WiggleEasing',
    ],
  }),
  page('motion', 'easeIn', {
    '.': [
      'easeIn',
      'easeOut',
      'easeInOut',
      'easeInBack',
      'easeOutBack',
      'easeInOutBack',
      'sineIn',
      'sineOut',
      'sineInOut',
      'sineOutIn',
      'quadIn',
      'quadOut',
      'quadInOut',
      'quadOutIn',
      'cubicIn',
      'cubicOut',
      'cubicInOut',
      'cubicOutIn',
      'quartIn',
      'quartOut',
      'quartInOut',
      'quartOutIn',
      'quintIn',
      'quintOut',
      'quintInOut',
      'quintOutIn',
      'expoIn',
      'expoOut',
      'expoInOut',
      'expoOutIn',
      'circIn',
      'circOut',
      'circInOut',
      'circOutIn',
      'springs',
      'bounces',
      'wiggles',
      'overshoots',
    ],
  }),
  page('motion', 'reverseEasing', { '.': ['reverseEasing', 'mirrorEasing', 'anticipate'] }),
  page('motion', 'animation', {
    '.': [
      'animation',
      'animations',
      'AnimationComposition',
      'AnimationDirection',
      'AnimationFill',
      'AnimationOptions',
      'AnimationStyle',
      'ReducedAnimationStyle',
      'ReduceMotion',
      'MotionTime',
      'WebNested',
      'WebProperties',
      'WebStyleObject',
    ],
  }),
  page('motion', 'transition', {
    '.': ['transition', 'transitions', 'TransitionOptions', 'TransitionStyle'],
  }),
  page('motion', 'scroll', {
    '.': [
      'scroll',
      'view',
      'viewTimeline',
      'scrollTimeline',
      'timelineScope',
      'AnimationRange',
      'AnimationTimeline',
      'RangeName',
      'RangeValue',
      'ScrollSource',
      'ScrollTimelineStyle',
      'TimelineAxis',
      'TimelineName',
      'TimelineScopeStyle',
      'ViewTimelineStyle',
    ],
  }),
  page('motion', 'on', {
    '.': [
      'on',
      'toggle',
      'EnterOnStyle',
      'EnterOptions',
      'KeepItem',
      'KeepOptions',
      'KeptOnStyle',
      'KeptToggleOnStyle',
      'OnOptions',
      'OnValues',
      'StateKey',
      'StateOnStyle',
      'StateTrigger',
      'ToggleOnStyle',
    ],
  }),
  page('motion', 'observeInView', { '.': ['observeInView'] }),
  page('motion', 'stagger', { '.': ['stagger', 'StaggerDelay', 'StaggerFrom', 'StaggerOptions'] }),
  page('motion', 'evaluate', {
    '.': [
      'evaluate',
      'progressAt',
      'mix',
      'interpolate',
      'clamp',
      'progress',
      'wrap',
      'FillMode',
      'InterpolateOptions',
      'IterationProgress',
      'PlayDirection',
      'Timing',
    ],
  }),
  page('motion', 'frame', {
    '.': [
      'frame',
      'cancelFrame',
      'frameData',
      'time',
      'startManualClock',
      'FrameData',
      'FrameFunction',
      'ManualClock',
    ],
  }),
  page('motion', 'styleValue', {
    '.': [
      'styleValue',
      'Cache',
      'LivePercent',
      'LiveValue',
      'StyleValue',
      'StyleValueCacheOption',
      'StyleValueEvent',
      'StyleValueInput',
      'StyleValueOptions',
    ],
  }),
  page('motion', 'transformValue', {
    '.': ['transformValue', 'mapValue', 'AnyStyleValue', 'MapTextOptions', 'MapValueOptions'],
  }),
  page('motion', 'springValue', {
    '.': ['springValue', 'followValue', 'FollowValueOptions', 'SpringValueOptions'],
  }),
  page('motion', 'animate', {
    '.': [
      'animate',
      'AnimatableValue',
      'AnimateControls',
      'AnimateElementKeyframes',
      'AnimateOptions',
      'AnimateValueOptions',
      'AnimateValueTarget',
      'SequenceAt',
      'SequenceOptions',
      'SequenceSegment',
      'SequenceSegmentOptions',
    ],
  }),
  page('motion', 'scrub', {
    '.': [
      'scrub',
      'pointerValue',
      'scrollVelocityValue',
      'scrollTo',
      'smoothScroll',
      'DriverAxis',
      'PointerValueOptions',
      'ScrollTarget',
      'ScrollToMotionOptions',
      'ScrollVelocityValueOptions',
      'ScrubStyle',
      'SmoothScrollOptions',
    ],
  }),
  page('motion', 'attrEffect', {
    '.': [
      'attrEffect',
      'propEffect',
      'createEffect',
      'Effect',
      'EffectInput',
      'EffectSource',
      'EffectWriter',
    ],
  }),
  page('motion', 'hover', {
    '.': [
      'hover',
      'press',
      'inView',
      'scrollInfo',
      'resize',
      'HoverEnd',
      'HoverStart',
      'InViewAmount',
      'InViewEnter',
      'InViewLeave',
      'InViewOptions',
      'PressEnd',
      'PressEndInfo',
      'PressEvent',
      'PressOptions',
      'PressStart',
      'ResizeInfo',
      'ScrollAxisInfo',
      'ScrollInfo',
      'ScrollInfoOptions',
    ],
  }),
  page('motion', 'scope', { '.': ['scope', 'delay', 'pipe', 'snap'] }),
  page('motion', 'react', {
    './react': [
      'Cache',
      'LivePercent',
      'LiveValue',
      'ToggleProps',
      'useMotionValue',
      'useSpringValue',
      'useTransformValue',
      'useInView',
      'useToggle',
      'useAnimate',
    ],
  }),
  page('motion', 'vue', {
    './vue': [
      'Cache',
      'LivePercent',
      'LiveValue',
      'ToggleProps',
      'useMotionValue',
      'useSpringValue',
      'useTransformValue',
      'useInView',
      'useToggle',
      'useAnimate',
    ],
  }),
  page(
    'motion',
    'react-native',
    {
      './react-native': [
        'Cache',
        'LivePercent',
        'LiveValue',
        'ToggleProps',
        'useAnimate',
        'useMotionValue',
        'useSpringValue',
        'useTransformValue',
        'NativeAnimate',
        'NativeAnimateControls',
        'NativeAnimateOptions',
        'NativeSpringOptions',
        'useInView',
        'useScrollProgress',
        'useTimelineProgress',
        'InViewProps',
        'MeasuredProps',
        'NativeInView',
        'NativeInViewOptions',
        'NativeRef',
        'ScrollProgress',
        'ScrollProgressOptions',
        'TimelineProgress',
        'NativeAmount',
        'NativeLayoutTransitionOptions',
        'NativeLayoutTransitionProps',
        'useLayoutTransition',
        'useToggle',
      ],
    },
    { isLive: false }
  ),
  page('motion', 'react-hybrid', {
    './react-hybrid': [
      'Cache',
      'LivePercent',
      'LiveValue',
      'SharedPercent',
      'SharedStyleValue',
      'ToggleProps',
      'HybridLayoutTransition',
      'HybridLayoutTransitionOptions',
      'HybridLayoutTransitionProps',
      'HybridPercent',
      'HybridValue',
      'HybridReadonlyValue',
      'HybridSpringOptions',
      'HybridAnimateOptions',
      'HybridAnimateControls',
      'HybridAnimate',
      'HybridRef',
      'HybridScrollHandler',
      'HybridScrollOptions',
      'HybridScroll',
      'HybridMeasuredProps',
      'HybridInViewProps',
      'HybridInViewOptions',
      'HybridInView',
      'HybridTimelineProgress',
      'useMotionValue',
      'useSpringValue',
      'useTransformValue',
      'useAnimate',
      'useToggle',
      'useInView',
      'useScrollProgress',
      'useTimelineProgress',
      'useLayoutTransition',
    ],
  }),
  page(
    'motion',
    'useLayoutTransition',
    {
      './react-hybrid/layout': [
        'HybridLayoutTransitionOptions',
        'HybridLayoutTransition',
        'HybridLayoutTransitionProps',
        'useLayoutTransition',
        'NativeLayoutTransitionOptions',
        'NativeLayoutTransition',
        'NativeLayoutTransitionProps',
      ],
      './react-native/layout': [
        'NativeLayoutTransitionOptions',
        'NativeLayoutTransition',
        'NativeLayoutTransitionProps',
        'useLayoutTransition',
      ],
    },
    { entry: 'react-hybrid/layout' }
  ),
  page('css', 'css', {
    '.': ['css', 'CssFunction', 'CssInput'],
    './create-instance': ['CssFunction', 'CssInput'],
  }),
  page('css', 'cx', { '.': ['cx', 'ClassNamesInput'], './create-instance': ['ClassNamesInput'] }),
  page('css', 'keyframes', {
    '.': ['keyframes', 'KeyframesFunction'],
    './create-instance': ['KeyframesFunction'],
  }),
  page('css', 'injectGlobal', {
    '.': ['injectGlobal', 'InjectGlobalFunction', 'InjectGlobalInput'],
    './create-instance': ['InjectGlobalFunction', 'InjectGlobalInput'],
  }),
  page('css', 'instance', {
    '.': ['cache', 'sheet', 'flush', 'hydrate', 'getRegisteredStyles', 'merge'],
  }),
  page(
    'css',
    'createInstance',
    {
      '.': ['CssInstance', 'InstanceOptions', 'SharedCache'],
      './create-instance': ['createInstance', 'CssInstance', 'InstanceOptions', 'SharedCache'],
    },
    { entry: 'create-instance' }
  ),
  page(
    'css',
    'types',
    {
      '.': [
        'Cache',
        'CacheOptions',
        'CSSObject',
        'GlobalStyleObject',
        'Interpolation',
        'Keyframes',
        'KeyframesSteps',
        'Register',
        'SerializedStyles',
        'Sheet',
        'StyleObject',
        'StyleTypeOptions',
        'Theme',
        'UmberCache',
        'UmberSheet',
        'WebStyleObject',
      ],
      './create-instance': [
        'Cache',
        'CacheOptions',
        'GlobalStyleObject',
        'KeyframesSteps',
        'Sheet',
        'StyleObject',
        'UmberCache',
        'UmberSheet',
        'WebStyleObject',
      ],
    },
    { isLive: false }
  ),
  page('rtl', 'rtl', { '.': ['rtl', 'RtlOptions', 'RtlPlugin', 'CachePlugin'] }),
  page('rtl', 'dir', { '.': ['dir', 'DirValues'] }),
  page('rtl', 'keep', { '.': ['keep'] }),
  page('cache', 'createCache', {
    '.': [
      'createCache',
      'UmberCacheOptions',
      'CacheOptions',
      'SerializedRule',
      'UmberCache',
      'UmberSheet',
    ],
  }),
  page(
    'server',
    'createInstance',
    {
      './create-instance': [
        'createInstance',
        'Cache',
        'StyleChunk',
        'CriticalOptions',
        'CriticalStyles',
        'CriticalChunks',
        'ServerInstance',
      ],
    },
    { entry: 'create-instance', isLive: false }
  ),
  page(
    'server',
    'cookie',
    { './cookie': ['themeCookie', 'readThemeChoices', 'CachePlugin', 'ThemeChoices'] },
    { isLive: false }
  ),
  page('is-prop-valid', 'react', { './react': ['isPropValid'] }),
  page('is-prop-valid', 'vue', { './vue': ['isPropValid'] }),
  page('is-prop-valid', 'react-native', { './react-native': ['isPropValid'] }),
  page(
    'next',
    'StyleRegistry',
    { '.': ['StyleRegistry', 'StyleRegistryProps', 'UmberCache'] },
    { isLive: false }
  ),
  page(
    'next',
    'cookie',
    { './cookie': ['themeCookie', 'readThemeChoices', 'CachePlugin', 'ThemeChoices'] },
    { isLive: false }
  ),
]

/** Each public API, with the page that documents it. */
export const apis: readonly DocsApi[] = pages.flatMap((docsPage) =>
  Object.entries(docsPage.exports).flatMap(([entry, names]) =>
    names.map((name) => ({
      package: docsPage.package,
      entry,
      name,
      route: docsPage.route,
      docs: docsPage.docs,
      demo: docsPage.demo,
    }))
  )
)
