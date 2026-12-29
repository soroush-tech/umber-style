import { at, state, styled } from '@umber-style/react-native'
import { Pressable, type PressableProps, Text, TextInput, View } from 'react-native'

export const Card = styled(View)(({ theme }) => ({
  backgroundColor: theme.palette.surface,
  borderColor: theme.palette.border,
  borderWidth: 1,
  borderRadius: theme.radii.lg,
  padding: theme.space[5],
  gap: theme.space[3],
}))

// Extending: the styles of Card, then these.
export const AccentCard = styled(Card)(({ theme }) => ({
  borderColor: theme.palette.primary,
  borderStyle: 'dashed',
}))

export const Title = styled(Text)(({ theme }) => ({
  color: theme.palette.text,
  fontSize: theme.fontSizes.lg,
  fontWeight: '700',
}))

export const Caption = styled(Text)(({ theme }) => ({
  color: theme.palette.muted,
  fontSize: theme.fontSizes.sm,
}))

export const Row = styled(View)(({ theme }) => ({
  flexDirection: 'row',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: theme.space[2],
}))

export const variantNames = ['solid', 'outline', 'ghost'] as const
export const sizeNames = ['sm', 'md', 'lg'] as const
export type SizeName = (typeof sizeNames)[number]

interface ButtonProps {
  variant?: (typeof variantNames)[number]
  sizing?: SizeName
}

// The color and the font size of a button reach the Text inside it.
export const Button = styled(Pressable, {
  shouldForwardProp: (prop) => prop !== 'variant' && prop !== 'sizing',
  // A Pressable has no role of its own.
  mapProps: (props: PressableProps & ButtonProps) => ({ role: 'button' as const, ...props }),
})<ButtonProps>(
  {
    alignItems: 'center',
    borderWidth: 2,
    ...at(state('pressed'), { opacity: 0.6 }),
    ...at(state('disabled'), { opacity: 0.4 }),
  },
  ({ theme, variant = 'solid', sizing = 'md' }) => {
    const { primary, onPrimary } = theme.palette
    const isSolid = variant === 'solid'
    const step = { sm: 1, md: 2, lg: 3 }[sizing]
    return {
      backgroundColor: isSolid ? primary : 'transparent',
      borderColor: variant === 'ghost' ? 'transparent' : primary,
      color: isSolid ? onPrimary : primary,
      borderRadius: theme.radii.full,
      paddingVertical: theme.space[step],
      paddingHorizontal: theme.space[step + 2],
      fontSize: theme.fontSizes[sizing],
    }
  }
)

export const Label = styled(Text)({ fontWeight: '600' })

export const Wide = styled(Button)({ alignSelf: 'stretch' })

export const Input = styled(TextInput)(({ theme }) => ({
  backgroundColor: theme.palette.sunken,
  borderColor: theme.palette.border,
  borderWidth: 1,
  borderRadius: theme.radii.md,
  color: theme.palette.text,
  fontSize: theme.fontSizes.md,
  padding: theme.space[3],
}))

// A prop sets the width.
export const Bar = styled(View)<{ size: number }>(({ theme, size }) => ({
  width: size,
  maxWidth: '100%',
  height: 14,
  borderRadius: theme.radii.full,
  backgroundColor: theme.palette.accent,
}))
