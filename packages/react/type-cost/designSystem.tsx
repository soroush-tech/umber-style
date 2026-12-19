// The shapes of a design system that costs the type checker most, for `check-type-cost.mjs`: a base
// component whose props are the HTML attributes of an element and groups of style props (several hundred
// members), a wrapper of `styled` with the five overloads that such an app writes, twenty components
// styled from the base with options, some with props that extend the base's and some with a few of their
// own, an element of each, and a theme through `defineTheme` with its typed `$modes`. It is compiled,
// never run: `pnpm typecheck` counts what the checker does.
import type {
  ComponentClass,
  ComponentProps,
  ComponentType,
  ElementType,
  HTMLAttributes,
  JSX,
  ReactNode,
  Ref,
} from 'react'
import {
  asIs,
  createStyle,
  defineTheme,
  styled as baseStyled,
  type CreateStyled,
  type CreateStyledComponent,
  type FilteringStyledOptions,
  type Interpolation,
  type PropsOf,
  type StyledOptions,
  type ThemeRefs,
} from '../src/index'

interface AppTheme {
  space: string[]
  colors: Record<string, string>
  radii: Record<string, string>
}

/** The options the wrapper adds: the key of the component in the theme, and styles that come last. */
interface CustomizationOptions {
  name?: string
  systemProps?: ReadonlyArray<Interpolation<never>>
}

type Tags = {
  [Tag in keyof JSX.IntrinsicElements]: CreateStyledComponent<
    { theme?: AppTheme; as?: ElementType },
    JSX.IntrinsicElements[Tag]
  >
}

interface AppStyled extends Tags {
  <
    C extends ComponentClass<ComponentProps<C>>,
    Forwarded extends keyof ComponentProps<C> & string = keyof ComponentProps<C> & string,
  >(
    component: C,
    options: FilteringStyledOptions<ComponentProps<C>, Forwarded> & CustomizationOptions
  ): CreateStyledComponent<
    Pick<PropsOf<C>, Forwarded> & { theme?: AppTheme },
    object,
    { ref?: Ref<InstanceType<C>> }
  >
  <
    C extends ComponentType<ComponentProps<C>>,
    Forwarded extends keyof ComponentProps<C> & string = keyof ComponentProps<C> & string,
  >(
    component: C,
    options: FilteringStyledOptions<ComponentProps<C>, Forwarded> & CustomizationOptions
  ): CreateStyledComponent<Pick<PropsOf<C>, Forwarded> & { theme?: AppTheme }>
  <C extends ComponentType<ComponentProps<C>>>(
    component: C,
    options?: StyledOptions<ComponentProps<C>> & CustomizationOptions
  ): CreateStyledComponent<PropsOf<C> & { theme?: AppTheme }>
  <
    Tag extends keyof JSX.IntrinsicElements,
    Forwarded extends keyof JSX.IntrinsicElements[Tag] & string = keyof JSX.IntrinsicElements[Tag] &
      string,
  >(
    tag: Tag,
    options: FilteringStyledOptions<JSX.IntrinsicElements[Tag], Forwarded> & CustomizationOptions
  ): CreateStyledComponent<
    { theme?: AppTheme; as?: ElementType },
    Pick<JSX.IntrinsicElements[Tag], Forwarded>
  >
  <Tag extends keyof JSX.IntrinsicElements>(
    tag: Tag,
    options?: StyledOptions<JSX.IntrinsicElements[Tag]> & CustomizationOptions
  ): CreateStyledComponent<{ theme?: AppTheme; as?: ElementType }, JSX.IntrinsicElements[Tag]>
}

const styled = baseStyled as CreateStyled as unknown as AppStyled

/** A filter that is not a type guard, as the helpers of style props return. */
const shouldForwardProp = (prop: string): boolean => !prop.startsWith('$')

type Responsive<T> =
  | T
  | null
  | readonly (T | null)[]
  | { readonly [breakpoint: string]: T | undefined }
type Side = '' | 'Top' | 'Right' | 'Bottom' | 'Left' | 'X' | 'Y' | 'Block' | 'Inline'

/** A group of style props, one for each side: `margin`, `marginTop`, ... */
type StyleGroup<Prefix extends string> = { [K in `${Prefix}${Side}`]?: Responsive<string | number> }

interface ViewProps
  extends
    Omit<HTMLAttributes<HTMLElement>, 'color'>,
    StyleGroup<'margin'>,
    StyleGroup<'padding'>,
    StyleGroup<'border'>,
    StyleGroup<'borderWidth'>,
    StyleGroup<'borderColor'>,
    StyleGroup<'inset'>,
    StyleGroup<'scrollMargin'>,
    StyleGroup<'scrollPadding'>,
    StyleGroup<'gap'>,
    StyleGroup<'size'> {
  bg?: keyof AppTheme['colors']
  color?: keyof AppTheme['colors']
  radius?: keyof AppTheme['radii']
}

const View = styled('div', { name: 'View', shouldForwardProp })<ViewProps>()

interface FlexProps extends ViewProps {
  direction?: Responsive<'row' | 'column'>
  isInline?: boolean
}

const Flex = styled(View, { name: 'Flex', shouldForwardProp })<FlexProps>(({ isInline }) => ({
  display: isInline ? 'inline-flex' : 'flex',
}))

// Components whose props extend the base's: every key of theirs is a key of the base too.
interface CardProps extends FlexProps {
  elevation?: number
}
interface PanelProps extends FlexProps {
  isOpen: boolean
}
interface BarProps extends FlexProps {
  position?: 'top' | 'bottom'
}
interface ListProps extends FlexProps {
  isDense?: boolean
}
interface ToolbarProps extends FlexProps {
  isWrapped?: boolean
}
interface SectionProps extends FlexProps {
  level?: 1 | 2 | 3
}

const Card = styled(Flex, { name: 'Card', shouldForwardProp })<CardProps>(
  ({ theme, elevation = 1 }) => ({ boxShadow: `0 ${elevation}px 2px ${theme.colors.shadow}` })
)
const Panel = styled(Flex, { name: 'Panel', shouldForwardProp })<PanelProps>(({ isOpen }) => ({
  display: isOpen ? 'flex' : 'none',
}))
const Bar = styled(Flex, { name: 'Bar', shouldForwardProp })<BarProps>(({ position }) => ({
  [position === 'bottom' ? 'bottom' : 'top']: 0,
}))
const List = styled(Flex, { name: 'List', shouldForwardProp })<ListProps>(({ theme, isDense }) => ({
  gap: isDense ? theme.space[0] : theme.space[2],
}))
const Toolbar = styled(Flex, { name: 'Toolbar', shouldForwardProp })<ToolbarProps>(
  ({ isWrapped }) => ({ flexWrap: isWrapped ? 'wrap' : 'nowrap' })
)
const Section = styled(Flex, { name: 'Section', shouldForwardProp })<SectionProps>(
  ({ theme, level = 1 }) => ({ paddingTop: theme.space[level] })
)

// Components with a few props of their own, which the base does not have.
const Badge = styled(Flex, { name: 'Badge', shouldForwardProp })<{ tone?: 'info' | 'danger' }>(
  ({ theme, tone = 'info' }) => ({ backgroundColor: theme.colors[tone] })
)
const Chip = styled(Flex, { name: 'Chip', shouldForwardProp })<{ isSelected: boolean }>(
  ({ isSelected }) => ({ fontWeight: isSelected ? 700 : 400 })
)
const Avatar = styled(Flex, { name: 'Avatar', shouldForwardProp })<{ diameter: number }>(
  ({ diameter }) => ({ width: diameter, height: diameter })
)
const Divider = styled(Flex, { name: 'Divider', shouldForwardProp })<{ isVertical?: boolean }>(
  ({ theme, isVertical }) => ({ [isVertical ? 'width' : 'height']: theme.space[0] })
)
const Tag = styled(Flex, { name: 'Tag', shouldForwardProp })<{ isRemovable?: boolean }>(
  ({ isRemovable }) => ({ paddingRight: isRemovable ? 4 : 8 })
)
const Callout = styled(Flex, { name: 'Callout', shouldForwardProp })<{ accent: string }>(
  ({ theme, accent }) => ({ borderLeftColor: theme.colors[accent] })
)
const Step = styled(Flex, { name: 'Step', shouldForwardProp })<{ isDone: boolean }>(
  ({ isDone }) => ({ opacity: isDone ? 0.6 : 1 })
)
const Meter = styled(Flex, { name: 'Meter', shouldForwardProp })<{ ratio: number }>(
  ({ ratio }) => ({ backgroundSize: `${ratio * 100}% 100%` })
)
const Notice = styled(Flex, { name: 'Notice', shouldForwardProp })<{ isSticky?: boolean }>(
  ({ isSticky }) => ({ position: isSticky ? 'sticky' : 'static' })
)
const Pill = styled(Flex, { name: 'Pill', shouldForwardProp })<{ isOutlined?: boolean }>(
  ({ theme, isOutlined }) => ({ borderRadius: theme.radii.round, borderWidth: isOutlined ? 1 : 0 })
)
const Frame = styled(Flex, { name: 'Frame', shouldForwardProp })<{ ratio?: string }>(
  ({ ratio = '16 / 9' }) => ({ aspectRatio: ratio })
)
const Rail = styled(Flex, { name: 'Rail', shouldForwardProp })<{ isCollapsed: boolean }>(
  ({ theme, isCollapsed }) => ({ width: isCollapsed ? theme.space[4] : theme.space[8] })
)
const Slot = styled(Flex, { name: 'Slot', shouldForwardProp })<{ area: string }>(({ area }) => ({
  gridArea: area,
}))
const Well = styled(Flex, { name: 'Well', shouldForwardProp })<{ isInset?: boolean }>(
  ({ theme, isInset }) => ({ padding: isInset ? theme.space[3] : theme.space[1] })
)

/** An element of each component, given props of the base and its own. */
export function DesignSystem({
  children,
  ...rest
}: Readonly<FlexProps & { children?: ReactNode }>) {
  return (
    <View {...rest}>
      <Card elevation={2} {...rest} />
      <Panel isOpen {...rest} />
      <Bar position="bottom" as="header" {...rest} />
      <List isDense {...rest} />
      <Toolbar isWrapped {...rest} />
      <Section level={2} {...rest} />
      <Badge tone="danger" marginTop={1} />
      <Chip isSelected padding={2} />
      <Avatar diameter={32} title="avatar" />
      <Divider isVertical />
      <Tag isRemovable bg="surface" />
      <Callout accent="info" role="note" />
      <Step isDone />
      <Meter ratio={0.5} />
      <Notice isSticky />
      <Pill isOutlined />
      <Frame ratio="4 / 3" />
      <Rail isCollapsed={false} />
      <Slot area="main" />
      <Well isInset>{children}</Well>
    </View>
  )
}

/** The theme of the design system, through `defineTheme`: the paths of its `$modes` are typed from it. */
export const appTheme = defineTheme({
  palette: {
    primary: '#1b5fd1',
    onPrimary: '#ffffff',
    secondary: '#7a3fd1',
    surface: '#ffffff',
    surfaceAlt: '#f4f5f7',
    text: '#1a1a1a',
    muted: '#666666',
    danger: '#c62828',
    warning: '#ed6c02',
    success: '#2e7d32',
    info: '#0288d1',
    border: '#d0d4da',
  },
  space: [0, 4, 8, 12, 16, 24, 32, 48, 64],
  sizes: { icon: 24, control: 40, sidebar: 280 },
  radii: { none: 0, small: 2, medium: 4, large: 8, round: 999 },
  fontSizes: { small: 12, body: 14, large: 16, h1: 32, h2: 24, h3: 20 },
  typography: {
    body: { fontFamily: 'sans-serif', fontSize: 14, lineHeight: 1.5, fontWeight: 400 },
    heading: { fontFamily: 'sans-serif', fontSize: 24, lineHeight: 1.2, fontWeight: 700 },
    caption: { fontFamily: 'sans-serif', fontSize: 12, lineHeight: 1.4, fontWeight: 400 },
    code: { fontFamily: 'monospace', fontSize: 13, lineHeight: 1.5, fontWeight: 400 },
  },
  shadows: { low: '0 1px 2px #0003', medium: '0 2px 8px #0003', high: '0 8px 24px #0004' },
  zIndex: { dropdown: 100, modal: 200, toast: 300 },
  transitions: { duration: { short: '150ms', medium: '250ms' }, easing: 'ease-in-out' },
  breakpoints: asIs({ sm: '600px', md: '900px', lg: '1200px' }),
  components: { Button: { height: 40 }, Card: { padding: 16 } },
  $modes: { zIndex: 'val', 'typography.code': 'asIs' },
})

/**
 * The style functions of an app that reads its theme as references (#11): the styles of a `createStyle`
 * over the theme above, each reading tokens of every mode through the theme of the function.
 */
const themed = createStyle(appTheme)

export const Surface = themed.styled('div', { name: 'Surface' })(({ theme }) => ({
  color: theme.palette.text,
  backgroundColor: theme.palette.surface,
  padding: theme.space[3],
  borderRadius: theme.radii.medium,
  boxShadow: theme.shadows.low,
  zIndex: theme.zIndex.modal,
  width: theme.sizes.sidebar,
  fontSize: theme.fontSizes.body,
  transition: `opacity ${theme.transitions.duration.short} ${theme.transitions.easing}`,
  [`@media (min-width: ${theme.breakpoints.md})`]: { padding: theme.space[5] },
  height: theme.components.Button.height,
}))

export const surfaceSheet = themed.StyleSheet.create((theme) => ({
  box: { color: theme.palette.primary, margin: theme.space[2] },
  title: { fontFamily: theme.typography.body.fontFamily, fontSize: theme.typography.body.fontSize },
}))

export const fadeIn = themed.keyframes((theme) => ({
  from: { opacity: 0, color: theme.palette.muted },
  to: { opacity: 1, color: theme.palette.text },
}))

/**
 * Two different themes related (#140): a style function annotated with the references of a plain theme
 * type, given to a `createStyle` over the theme of `defineTheme`, which has `$modes`. The checker
 * relates the two instantiations of `ThemeRefs`; it cost about 2,200,000 instantiations when the search
 * for a mode below a node walked the theme.
 */
interface PlainTheme {
  palette: { primary: string; text: string }
  space: number[]
  sizes: { icon: number }
  typography: { body: { fontSize: number } }
  components: { Button: { height: number } }
}
type PlainRefs = ThemeRefs<PlainTheme>

export const Related = themed.styled('div', { name: 'Related' })(
  ({ theme }: { theme: PlainRefs }) => ({
    color: theme.palette.text,
    padding: theme.space[2],
    width: theme.sizes.icon,
    fontSize: theme.typography.body.fontSize,
    height: theme.components.Button.height,
  })
)
