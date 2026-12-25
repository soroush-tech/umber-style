import {
  at,
  state,
  styled,
  type Theme,
  type ThemeRefs,
  useMediaQuery,
  type WebStyleObject,
} from '@umber-style/react'
import { type ComponentProps, type MouseEvent, type ReactNode, useState } from 'react'
import { Box, Button, Code, Grid, Label, Row, Section, Stack } from '../ui'

// 1. basics: an object, a function of props, a function of the theme, name and slot
const ObjectBox = styled('div', { name: 'ObjectBox' })({
  padding: 12,
  borderRadius: 8,
  border: '2px dashed currentColor',
})
const PropBox = styled('div', { name: 'PropBox' })<{ size: number }>(({ size }) => ({
  width: size,
  height: 24,
  background: 'currentColor',
  borderRadius: 4,
}))
const ThemeText = styled('p', { name: 'ThemeText', slot: 'title' })(({ theme }) => ({
  margin: 0,
  color: theme.palette.primary,
  fontWeight: 700,
}))

// Several styles merge in order; a function may return a list.
const Toggle = styled.div<{ isOn: boolean }>(
  { padding: 8, borderRadius: 8 },
  ({ theme }) => ({ border: `1px solid ${theme.palette.border}` }),
  ({ theme, isOn }) => [
    isOn && { backgroundColor: theme.palette.primary, color: theme.palette.onPrimary },
    !isOn && { opacity: 0.8 },
  ]
)

// Template strings, with a function of the theme in them.
const Template = styled('p', { name: 'Template' })`
  margin: 0;
  color: ${({ theme }) => theme.palette.accent};
  &:hover {
    text-decoration: underline;
  }
`

// A styled component used as a selector (target gives it a stable class).
const Icon = styled('span', { name: 'Icon', target: 'show-icon' })({
  display: 'inline-block',
  transition: 'rotate 200ms',
})
const IconButton = styled(Button, { name: 'IconButton' })`
  &:hover ${Icon} {
    rotate: 90deg;
  }
`

// mapProps: a prop that stands for others.
interface ChipProps extends ComponentProps<'span'> {
  count: number
}

const Chip = styled('span', {
  name: 'Chip',
  mapProps: ({ count, ...props }: ChipProps) => ({
    ...props,
    children: `${count} items`,
    title: `count ${count}`,
  }),
})<{ count: number }>(({ theme }) => ({
  padding: '2px 10px',
  borderRadius: theme.radii.full,
  backgroundColor: theme.palette.sunken,
}))

// inputMemo: the style function is not called again for the same props and theme.
const Memo = styled('span', { name: 'Memo', inputMemo: true })<{ weight: number }>(
  ({ theme, weight }) => ({
    fontWeight: weight,
    color: theme.palette.text,
  })
)

export function Basics() {
  const [size, setSize] = useState(120)
  const [isOn, setOn] = useState(false)
  return (
    <Section
      id="basics"
      title="styled basics"
      caption="An object, a function of props, a function of the theme, names and slots, lists, templates, component selectors, mapProps and the input memo."
    >
      <Grid min={220}>
        <ObjectBox>Object style</ObjectBox>
        <Stack gap={2}>
          <PropBox size={size} />
          <Row>
            <Button onClick={() => setSize(size === 120 ? 200 : 120)}>width: {size}px</Button>
          </Row>
        </Stack>
        <ThemeText>Function of the theme, name + slot</ThemeText>
        <Toggle isOn={isOn}>
          <Row>
            <Button onClick={() => setOn(!isOn)}>isOn: {String(isOn)}</Button>
          </Row>
        </Toggle>
        <Template>Template form (hover me)</Template>
        <Row>
          <IconButton>
            <Icon>+</Icon> component selector
          </IconButton>
          <Chip count={3} />
          <Memo weight={800}>inputMemo</Memo>
        </Row>
      </Grid>
    </Section>
  )
}

// 2. variants and shouldForwardProp
const variantNames = ['solid', 'outline', 'ghost'] as const
const sizeNames = ['sm', 'md', 'lg'] as const
type VariantName = (typeof variantNames)[number]
type SizeName = (typeof sizeNames)[number]

const variants: Record<VariantName, (theme: ThemeRefs<Theme>) => WebStyleObject> = {
  solid: (theme) => ({ backgroundColor: theme.palette.primary, color: theme.palette.onPrimary }),
  outline: (theme) => ({
    border: `2px solid ${theme.palette.primary}`,
    color: theme.palette.primary,
  }),
  ghost: (theme) => ({ color: theme.palette.primary, borderColor: 'transparent' }),
}
const sizes: Record<SizeName, WebStyleObject> = {
  sm: { padding: '4px 10px' },
  md: { padding: '8px 16px' },
  lg: { padding: '14px 24px', fontSize: 18 },
}

const Variant = styled(Button, {
  name: 'Variant',
  shouldForwardProp: (prop) => prop !== 'variant' && prop !== 'sizing',
})<{ variant: VariantName; sizing: SizeName }>(
  ({ theme, variant }) => variants[variant](theme),
  ({ sizing }) => sizes[sizing]
)

export function Variants() {
  const [sizing, setSizing] = useState<SizeName>('md')
  const [markup, setMarkup] = useState('click a button to see its attributes')
  const show = (event: MouseEvent<HTMLButtonElement>) =>
    setMarkup(event.currentTarget.getAttributeNames().join(', '))
  return (
    <Section
      id="variants"
      title="Variants"
      caption="Props choose the style; shouldForwardProp keeps variant and sizing off the DOM element."
    >
      <Row>
        {sizeNames.map((key) => (
          <Button key={key} aria-pressed={sizing === key} onClick={() => setSizing(key)}>
            {key}
          </Button>
        ))}
      </Row>
      <Row>
        {variantNames.map((key) => (
          <Variant key={key} variant={key} sizing={sizing} data-kind={key} onClick={show}>
            {key}
          </Variant>
        ))}
      </Row>
      <span>
        Attributes on the element: <Code>{markup}</Code>
      </span>
    </Section>
  )
}

// 3. extending and `as`
// `as` changes the element, not the props the types allow: the `href` of `as="a"` is declared here.
const Base = styled('button', { name: 'Base' })<{ href?: string }>(({ theme }) => ({
  font: 'inherit',
  padding: '8px 16px',
  borderRadius: theme.radii.sm,
  border: `1px solid ${theme.palette.primary}`,
  background: 'transparent',
  color: theme.palette.primary,
  textDecoration: 'none',
  display: 'inline-block',
  cursor: 'pointer',
}))
const Wide = styled(Base, { name: 'Wide' })({ width: '100%', textAlign: 'center' })
interface PlainProps {
  className?: string
  children?: ReactNode
}
const Plain = ({ className, children }: PlainProps) => <em className={className}>{children}</em>
const Wrapped = styled(Plain)(({ theme }) => ({ color: theme.palette.accent, fontWeight: 700 }))

const tagNames = ['button', 'a', 'div'] as const
type TagName = (typeof tagNames)[number]

export function Extending() {
  const [tag, setTag] = useState<TagName>('button')
  return (
    <Section
      id="extending"
      title="Extending and as"
      caption="styled(Component) adds styles to one element; styled(AnyComponent) passes a className; as changes the element."
    >
      <Row>
        {tagNames.map((name) => (
          <Button key={name} aria-pressed={tag === name} onClick={() => setTag(name)}>
            as={name}
          </Button>
        ))}
      </Row>
      <Base as={tag} href={tag === 'a' ? '#extending' : undefined}>
        rendered as &lt;{tag}&gt;
      </Base>
      <Wide>styled(Base): one element, both styles</Wide>
      <Wrapped>styled(Plain): the component receives the className</Wrapped>
    </Section>
  )
}

// 4. selectors, pseudo-classes, media and container queries, states
const Menu = styled('ul', { name: 'Menu' })(({ theme }) => ({
  listStyle: 'none',
  margin: 0,
  padding: 0,
  display: 'grid',
  gap: theme.space[2],
  gridTemplateColumns: '1fr',
  '> li': {
    padding: theme.space[3],
    borderRadius: theme.radii.sm,
    backgroundColor: theme.palette.sunken,
    transition: 'translate 150ms',
  },
  '> li:nth-of-type(odd)': { fontWeight: 700 },
  '> li:hover': { translate: '0 -2px' },
  '> li:hover::after': { content: '" *"' },
  [`@media (min-width: ${theme.breakpoints.md})`]: { gridTemplateColumns: 'repeat(3, 1fr)' },
}))

const States = styled('button', { name: 'States' })(({ theme }) => ({
  font: 'inherit',
  padding: '10px 18px',
  border: 0,
  borderRadius: theme.radii.sm,
  backgroundColor: theme.palette.primary,
  color: theme.palette.onPrimary,
  transition: 'scale 120ms, opacity 120ms',
  ...at(state('hovered'), { scale: 1.04 }),
  ...at(state('pressed'), { scale: 0.96 }),
  ...at(state('focused'), { outline: `3px solid ${theme.palette.accent}`, outlineOffset: 2 }),
  ...at(state('disabled'), { opacity: 0.45 }),
}))

const Container = styled('div')({
  containerType: 'inline-size',
  resize: 'horizontal',
  overflow: 'auto',
  maxWidth: '100%',
})
const Responsive = styled('div', { name: 'Responsive' })(({ theme }) => ({
  padding: theme.space[3],
  borderRadius: theme.radii.md,
  border: `2px dashed ${theme.palette.border}`,
  '&::before': { content: '"narrow container"' },
  '@container (min-width: 420px)': {
    borderColor: theme.palette.primary,
    '&::before': { content: '"wide container"' },
  },
}))

export function Selectors() {
  const isWide = useMediaQuery('(min-width: 720px)')
  return (
    <Section
      id="selectors"
      title="Selectors and queries"
      caption="Nested selectors, pseudo-classes and elements, media and container queries, state() keys and useMediaQuery."
    >
      <Menu>
        <li>one</li>
        <li>two</li>
        <li>three</li>
      </Menu>
      <Row>
        <States>hover, press, Tab to focus</States>
        <States disabled>disabled</States>
      </Row>
      <Label>drag the corner</Label>
      <Container>
        <Responsive />
      </Container>
      <Box>
        useMediaQuery('(min-width: 720px)'): <Code>{String(isWide)}</Code>
      </Box>
    </Section>
  )
}
