// The shapes of a design system written once on `@umber-style/react-hybrid`, for `check-type-cost.mjs`:
// a theme through `defineTheme` with its typed `$modes`, the style of `createStyle` over it, a sheet
// from `StyleSheet.create`, and about a dozen components styled over the hosts of React Native (`View`,
// `Text`, `Pressable`) with the shared style types: state blocks through `at(state(...))`, `web` and
// `native` parts, style functions that read the theme and the component's own props, and the public
// type of the shared styled components. It is compiled, never run: `pnpm typecheck` counts what the
// checker does.
import { Pressable, Text, View } from 'react-native'
import {
  at,
  createStyle,
  defineTheme,
  state,
  StyleSheet,
  val,
  type SharedPublicComponent,
  type SharedStyledComponent,
} from '@umber-style/react-hybrid'

const theme = defineTheme({
  palette: {
    primary: '#8a4b2a',
    onPrimary: '#ffffff',
    surface: '#fffaf5',
    border: '#d9c7b8',
    danger: '#b3261e',
    text: '#201a17',
    muted: '#6b5d54',
  },
  space: val([0, 4, 8, 12, 16, 24, 32]),
  radii: { sm: 4, md: 8, lg: 16, pill: 999 },
  fontSizes: { sm: 12, md: 14, lg: 18, xl: 24 },
  $modes: { space: 'val' },
})

const { styled, useStyle } = createStyle(theme)

const sheet = StyleSheet.create({
  card: { padding: 16, borderRadius: 8, borderWidth: 1, web: { boxShadow: '0 1px 2px #0003' } },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  muted: { opacity: 0.7 },
})

/** The state blocks every pressable component of the system writes. */
const interactive = {
  ...at(state('hovered'), { opacity: 0.9 }),
  ...at(state('pressed'), { opacity: 0.7 }),
  ...at(state('focused'), { borderWidth: 2 }),
  ...at(state('disabled'), { opacity: 0.4 }),
}

type Tone = 'neutral' | 'primary' | 'danger'
type Size = 'sm' | 'md' | 'lg'

export const Box = styled(View)({ display: 'flex', flexDirection: 'column' })

export const Stack = styled(View)<{ gap?: 1 | 2 | 3 | 4 }>(({ theme, gap = 2 }) => ({
  display: 'flex',
  flexDirection: 'column',
  gap: theme.space[gap],
}))

export const Row = styled(View)<{ wrap?: boolean }>(({ theme, wrap }) => ({
  display: 'flex',
  flexDirection: 'row',
  flexWrap: wrap ? 'wrap' : 'nowrap',
  alignItems: 'center',
  gap: theme.space[2],
}))

export const Card = styled(View)(({ theme }) => ({
  padding: theme.space[4],
  borderRadius: theme.radii.md,
  borderWidth: 1,
  borderColor: theme.palette.border,
  backgroundColor: theme.palette.surface,
  web: { boxShadow: '0 1px 2px #0003', '&:hover': { borderColor: theme.palette.primary } },
  native: { elevation: 1 },
}))

export const Heading = styled(Text)<{ level?: 1 | 2 | 3 }>(({ theme, level = 2 }) => ({
  color: theme.palette.text,
  fontSize: level === 1 ? theme.fontSizes.xl : theme.fontSizes.lg,
  fontWeight: 'bold',
  margin: 0,
}))

export const Label = styled(Text)<{ muted?: boolean }>(({ theme, muted }) => ({
  color: muted ? theme.palette.muted : theme.palette.text,
  fontSize: theme.fontSizes.md,
}))

export const Button = styled(Pressable)<{ tone?: Tone; size?: Size }>(
  ({ theme, tone = 'neutral', size = 'md' }) => ({
    paddingHorizontal: size === 'sm' ? theme.space[2] : theme.space[4],
    paddingVertical: theme.space[2],
    borderRadius: theme.radii.pill,
    backgroundColor: tone === 'neutral' ? theme.palette.surface : theme.palette[tone],
    web: { cursor: 'pointer', transition: 'opacity 120ms' },
    ...interactive,
  })
)

export const IconButton = styled(Pressable)({
  width: 40,
  height: 40,
  alignItems: 'center',
  justifyContent: 'center',
  borderRadius: 20,
  ...interactive,
})

export const ListItem = styled(Pressable)(({ theme }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  padding: theme.space[3],
  borderBottomWidth: 1,
  borderColor: theme.palette.border,
  ...at(state('hovered'), { backgroundColor: theme.palette.surface }),
  ...at(state('pressed'), { opacity: 0.8 }),
}))

export const Badge = styled(View)<{ tone?: Tone }>(({ theme, tone = 'neutral' }) => ({
  paddingHorizontal: theme.space[2],
  borderRadius: theme.radii.sm,
  backgroundColor: tone === 'neutral' ? theme.palette.border : theme.palette[tone],
}))

export const Divider = styled(View)(({ theme }) => ({
  height: 1,
  backgroundColor: theme.palette.border,
  alignSelf: 'stretch',
}))

export const Field = styled(View)({
  flexDirection: 'column',
  gap: 4,
  ...at(state('focused'), { borderColor: '#8a4b2a' }),
  ...at(state('disabled'), { opacity: 0.5 }),
})

export const Panel = () => {
  const styles = useStyle(sheet)
  return <Card style={[styles.card, styles.muted]} />
}

/** What a library exports: the shared styled component without its state props. */
export type ButtonProps = { tone?: Tone; size?: Size }
export const PublicButton: SharedPublicComponent<typeof Pressable, ButtonProps> =
  Button as SharedStyledComponent<typeof Pressable, ButtonProps>
export const PublicCard: SharedPublicComponent<typeof View, object> = Card
